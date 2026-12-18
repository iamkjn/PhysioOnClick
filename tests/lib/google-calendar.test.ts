import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createEvent,
  deleteEvent,
  getBusy,
  googleCalendarConfig,
  isGoogleCalendarConfigured,
  moveEvent,
  resetGoogleTokenCache,
  type GoogleCalendarConfig,
} from "@/lib/google-calendar";

const config: GoogleCalendarConfig = { clientId: "id", clientSecret: "secret", refreshToken: "refresh", calendarId: "cal@example.com" };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Token call first, then whatever the test queues for the API call. */
function fakeFetch(...apiResponses: Response[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const queue = [json({ access_token: "tok", expires_in: 3600 }), ...apiResponses];
  const fn = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const next = queue.shift();
    if (!next) throw new Error("unexpected extra fetch");
    return next;
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

beforeEach(() => resetGoogleTokenCache());

describe("config", () => {
  it("is off unless all three secrets are set", () => {
    expect(isGoogleCalendarConfigured({})).toBe(false);
    expect(isGoogleCalendarConfigured({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b" })).toBe(false);
    expect(googleCalendarConfig({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b", GOOGLE_REFRESH_TOKEN: "c" })).toEqual({
      clientId: "a",
      clientSecret: "b",
      refreshToken: "c",
      calendarId: "primary",
    });
  });
});

describe("sign-in", () => {
  it("exchanges the refresh token once and reuses the access token", async () => {
    const { fn, calls } = fakeFetch(json({ calendars: { "cal@example.com": { busy: [] } } }), json({ calendars: {} }));
    await getBusy("2026-12-21T00:00:00Z", "2026-12-22T00:00:00Z", config, fn);
    await getBusy("2026-12-21T00:00:00Z", "2026-12-22T00:00:00Z", config, fn);
    expect(calls.filter((c) => c.url.includes("oauth2.googleapis.com"))).toHaveLength(1);
    expect(String(calls[0].init?.body)).toContain("grant_type=refresh_token");
    expect((calls[1].init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("reports a failed sign-in without leaking secrets", async () => {
    const { fn } = fakeFetch();
    const failing = vi.fn(async () => json({ error: "invalid_grant" }, 400)) as unknown as typeof fetch;
    const result = await getBusy("a", "b", config, failing);
    expect(result).toEqual({ ok: false, status: 401, error: "Google sign-in failed." });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("getBusy", () => {
  it("returns the busy intervals for the calendar", async () => {
    const { fn, calls } = fakeFetch(json({ calendars: { "cal@example.com": { busy: [{ start: "2026-12-21T10:00:00Z", end: "2026-12-21T11:00:00Z" }] } } }));
    const result = await getBusy("2026-12-21T00:00:00Z", "2026-12-22T00:00:00Z", config, fn);
    expect(result).toEqual({ ok: true, value: [{ start: "2026-12-21T10:00:00Z", end: "2026-12-21T11:00:00Z" }] });
    expect(calls[1].url).toContain("/freeBusy");
    expect(JSON.parse(String(calls[1].init?.body)).items).toEqual([{ id: "cal@example.com" }]);
  });

  it("surfaces an API error as a failure, not an empty calendar", async () => {
    const { fn } = fakeFetch(json({}, 403));
    const result = await getBusy("a", "b", config, fn);
    expect(result.ok).toBe(false);
  });
});

describe("createEvent", () => {
  const input = {
    summary: "Physiotherapy video appointment",
    startISO: "2026-12-21T10:00:00.000Z",
    minutes: 60,
    attendeeEmail: "patient@example.com",
    attendeeName: "A Patient",
    requestId: "booking-1",
    privateProperties: { bookingKey: "abc" },
  };

  it("asks Google for a Meet link on video bookings and invites the guest", async () => {
    const { fn, calls } = fakeFetch(json({ id: "evt123", hangoutLink: "https://meet.google.com/abc-defg-hij", htmlLink: "https://calendar.google.com/x" }));
    const result = await createEvent({ ...input, withMeet: true }, config, fn);
    expect(result).toEqual({ ok: true, value: { eventId: "evt123", meetUrl: "https://meet.google.com/abc-defg-hij", htmlLink: "https://calendar.google.com/x" } });
    expect(calls[1].url).toContain("sendUpdates=all");
    expect(calls[1].url).toContain("conferenceDataVersion=1");
    const body = JSON.parse(String(calls[1].init?.body));
    expect(body.end.dateTime).toBe("2026-12-21T11:00:00.000Z");
    expect(body.attendees).toEqual([{ email: "patient@example.com", displayName: "A Patient" }]);
    expect(body.conferenceData.createRequest).toEqual({ requestId: "booking-1", conferenceSolutionKey: { type: "hangoutsMeet" } });
    expect(body.extendedProperties.private).toEqual({ bookingKey: "abc" });
  });

  it("puts the address on a home visit and makes no Meet room", async () => {
    const { fn, calls } = fakeFetch(json({ id: "evt9" }));
    const result = await createEvent({ ...input, location: "1 Example Street, Glasgow G31 1AA" }, config, fn);
    expect(result).toEqual({ ok: true, value: { eventId: "evt9" } });
    expect(calls[1].url).not.toContain("conferenceDataVersion");
    const body = JSON.parse(String(calls[1].init?.body));
    expect(body.location).toBe("1 Example Street, Glasgow G31 1AA");
    expect(body.conferenceData).toBeUndefined();
  });

  it("fails if Google gives back no event id", async () => {
    const { fn } = fakeFetch(json({}));
    expect(await createEvent(input, config, fn)).toEqual({ ok: false, status: 502, error: "Google Calendar returned no event id." });
  });

  it("maps a server error to 502", async () => {
    const { fn } = fakeFetch(json({}, 503));
    expect(await createEvent(input, config, fn)).toMatchObject({ ok: false, status: 502 });
  });
});

describe("deleteEvent and moveEvent", () => {
  it("cancels and emails the guest; already-gone counts as done", async () => {
    const a = fakeFetch(new Response(null, { status: 204 }));
    expect(await deleteEvent("evt123", config, a.fn)).toEqual({ ok: true, value: null });
    expect(a.calls[1].url).toContain("/events/evt123?sendUpdates=all");
    expect(a.calls[1].init?.method).toBe("DELETE");

    resetGoogleTokenCache();
    const b = fakeFetch(json({}, 410));
    expect(await deleteEvent("evt123", config, b.fn)).toEqual({ ok: true, value: null });
  });

  it("rejects event ids that could alter the URL", async () => {
    const { fn } = fakeFetch();
    expect(await deleteEvent("../calendars", config, fn)).toMatchObject({ ok: false, status: 400 });
    expect(await moveEvent("a/b", "2026-12-21T10:00:00Z", 60, config, fn)).toMatchObject({ ok: false, status: 400 });
    expect(fn).not.toHaveBeenCalled();
  });

  it("moves an event to a new start and end", async () => {
    const { fn, calls } = fakeFetch(json({ id: "evt123" }));
    expect(await moveEvent("evt123", "2026-12-22T10:00:00.000Z", 30, config, fn)).toEqual({ ok: true, value: null });
    expect(calls[1].init?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({
      start: { dateTime: "2026-12-22T10:00:00.000Z" },
      end: { dateTime: "2026-12-22T10:30:00.000Z" },
    });
  });
});
