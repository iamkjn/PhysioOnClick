/**
 * Google Calendar client for the Google booking route (phase 1: not wired into
 * any page or API route yet, and off unless the env vars below are set).
 *
 * Plain `fetch` against the REST API, so it runs on Cloudflare Workers (the
 * `googleapis` package does not). Auth is OAuth with a refresh token for the
 * owner's own Google account: that works on a personal Gmail, which a service
 * account cannot (it cannot create Meet links or invite guests without
 * Workspace domain-wide delegation).
 *
 * Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN,
 *      GOOGLE_BOOKING_CALENDAR_ID (optional, defaults to "primary").
 *
 * Every function takes an optional `fetchImpl` so tests never touch the network.
 */
import type { BusyInterval } from "@/lib/native-slots";

type FetchLike = typeof fetch;

export type GoogleResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/calendar/v3";

export type GoogleCalendarConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  calendarId: string;
};

export function googleCalendarConfig(env: Record<string, string | undefined> = process.env): GoogleCalendarConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET;
  const refreshToken = env.GOOGLE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;
  return { clientId, clientSecret, refreshToken, calendarId: env.GOOGLE_BOOKING_CALENDAR_ID || "primary" };
}

export function isGoogleCalendarConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return googleCalendarConfig(env) !== null;
}

// One cached token per isolate; refreshed a minute before it expires.
let cached: { token: string; expiresAt: number; key: string } | null = null;

export function resetGoogleTokenCache() {
  cached = null;
}

async function accessToken(config: GoogleCalendarConfig, fetchImpl: FetchLike, now = Date.now()): Promise<GoogleResult<string>> {
  const key = `${config.clientId}:${config.refreshToken}`;
  if (cached && cached.key === key && cached.expiresAt - 60_000 > now) return { ok: true, value: cached.token };
  let res: Response;
  try {
    res = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        refresh_token: config.refreshToken,
        grant_type: "refresh_token",
      }),
    });
  } catch {
    return { ok: false, status: 502, error: "Could not reach Google to sign in." };
  }
  if (!res.ok) return { ok: false, status: res.status === 400 || res.status === 401 ? 401 : 502, error: "Google sign-in failed." };
  const json = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
  if (!json?.access_token) return { ok: false, status: 502, error: "Google sign-in returned no token." };
  cached = { token: json.access_token, expiresAt: now + (json.expires_in ?? 3600) * 1000, key };
  return { ok: true, value: json.access_token };
}

async function call<T>(
  config: GoogleCalendarConfig,
  fetchImpl: FetchLike,
  path: string,
  init: { method: string; body?: unknown },
  parse: (json: unknown) => T,
): Promise<GoogleResult<T>> {
  const token = await accessToken(config, fetchImpl);
  if (!token.ok) return token;
  let res: Response;
  try {
    res = await fetchImpl(`${API}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${token.value}`,
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
  } catch {
    return { ok: false, status: 502, error: "Could not reach Google Calendar." };
  }
  // 410 on delete means it is already gone: treat as done.
  if (init.method === "DELETE" && (res.ok || res.status === 410 || res.status === 404)) return { ok: true, value: parse(null) };
  if (!res.ok) {
    if (res.status === 401) cached = null;
    return { ok: false, status: res.status === 409 ? 409 : res.status >= 500 ? 502 : res.status, error: `Google Calendar returned ${res.status}.` };
  }
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  return { ok: true, value: parse(json) };
}

/** Busy times between two instants, across the configured calendar. */
export async function getBusy(
  timeMinISO: string,
  timeMaxISO: string,
  config: GoogleCalendarConfig,
  fetchImpl: FetchLike = fetch,
): Promise<GoogleResult<BusyInterval[]>> {
  return call(
    config,
    fetchImpl,
    "/freeBusy",
    { method: "POST", body: { timeMin: timeMinISO, timeMax: timeMaxISO, items: [{ id: config.calendarId }] } },
    (json) => {
      const calendars = (json as { calendars?: Record<string, { busy?: BusyInterval[] }> } | null)?.calendars;
      const entry = calendars ? Object.values(calendars)[0] : undefined;
      return (entry?.busy ?? []).filter((b) => typeof b?.start === "string" && typeof b?.end === "string");
    },
  );
}

export type CreateEventInput = {
  summary: string;
  description?: string;
  startISO: string;
  minutes: number;
  attendeeEmail: string;
  attendeeName?: string;
  /** Home visits: the address. */
  location?: string;
  /** Video: ask Google for a Meet link. */
  withMeet?: boolean;
  /** Stable id for this attempt, so a retry never makes a second Meet room. */
  requestId: string;
  /** Saved on the event so we can find it again: booking id, service, etc. */
  privateProperties?: Record<string, string>;
};

export type CreatedEvent = { eventId: string; meetUrl?: string; htmlLink?: string };

export async function createEvent(
  input: CreateEventInput,
  config: GoogleCalendarConfig,
  fetchImpl: FetchLike = fetch,
): Promise<GoogleResult<CreatedEvent>> {
  const end = new Date(Date.parse(input.startISO) + input.minutes * 60_000).toISOString();
  const body: Record<string, unknown> = {
    summary: input.summary,
    ...(input.description ? { description: input.description } : {}),
    ...(input.location ? { location: input.location } : {}),
    start: { dateTime: input.startISO },
    end: { dateTime: end },
    attendees: [{ email: input.attendeeEmail, ...(input.attendeeName ? { displayName: input.attendeeName } : {}) }],
    ...(input.privateProperties ? { extendedProperties: { private: input.privateProperties } } : {}),
    ...(input.withMeet
      ? { conferenceData: { createRequest: { requestId: input.requestId, conferenceSolutionKey: { type: "hangoutsMeet" } } } }
      : {}),
  };
  const query = `?sendUpdates=all${input.withMeet ? "&conferenceDataVersion=1" : ""}`;
  return call(config, fetchImpl, `/calendars/${encodeURIComponent(config.calendarId)}/events${query}`, { method: "POST", body }, (json) => {
    const event = json as {
      id?: string;
      hangoutLink?: string;
      htmlLink?: string;
      conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
    } | null;
    const meetUrl = event?.hangoutLink ?? event?.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri;
    return { eventId: event?.id ?? "", ...(meetUrl ? { meetUrl } : {}), ...(event?.htmlLink ? { htmlLink: event.htmlLink } : {}) };
  }).then((r) => (r.ok && !r.value.eventId ? { ok: false as const, status: 502, error: "Google Calendar returned no event id." } : r));
}

/** Cancel: removes the event and emails the guest. Already-gone counts as done. */
export async function deleteEvent(eventId: string, config: GoogleCalendarConfig, fetchImpl: FetchLike = fetch): Promise<GoogleResult<null>> {
  if (!/^[a-zA-Z0-9_-]+$/.test(eventId)) return { ok: false, status: 400, error: "Invalid event id." };
  return call(config, fetchImpl, `/calendars/${encodeURIComponent(config.calendarId)}/events/${eventId}?sendUpdates=all`, { method: "DELETE" }, () => null);
}

/** Reschedule: moves the event and emails the guest. */
export async function moveEvent(
  eventId: string,
  startISO: string,
  minutes: number,
  config: GoogleCalendarConfig,
  fetchImpl: FetchLike = fetch,
): Promise<GoogleResult<null>> {
  if (!/^[a-zA-Z0-9_-]+$/.test(eventId)) return { ok: false, status: 400, error: "Invalid event id." };
  const end = new Date(Date.parse(startISO) + minutes * 60_000).toISOString();
  return call(
    config,
    fetchImpl,
    `/calendars/${encodeURIComponent(config.calendarId)}/events/${eventId}?sendUpdates=all`,
    { method: "PATCH", body: { start: { dateTime: startISO }, end: { dateTime: end } } },
    () => null,
  );
}

export type CalendarEntry = { id: string; title: string; start: string; end: string; where?: string; meetUrl?: string; free: boolean };

/** Every event between two instants, for the admin calendar view. */
export async function listEvents(
  timeMinISO: string,
  timeMaxISO: string,
  config: GoogleCalendarConfig,
  fetchImpl: FetchLike = fetch,
): Promise<GoogleResult<CalendarEntry[]>> {
  const query = new URLSearchParams({ singleEvents: "true", orderBy: "startTime", maxResults: "500", timeMin: timeMinISO, timeMax: timeMaxISO });
  return call(
    config,
    fetchImpl,
    `/calendars/${encodeURIComponent(config.calendarId)}/events?${query}`,
    { method: "GET" },
    (json) => {
      type Item = { id?: string; summary?: string; status?: string; location?: string; hangoutLink?: string; transparency?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } };
      return ((json as { items?: Item[] } | null)?.items ?? [])
        .filter((e) => e.id && e.status !== "cancelled")
        .map((e) => ({
          id: e.id!,
          title: e.summary || "(no title)",
          start: e.start?.dateTime ?? e.start?.date ?? "",
          end: e.end?.dateTime ?? e.end?.date ?? "",
          where: e.location,
          meetUrl: e.hangoutLink,
          free: e.transparency === "transparent",
        }));
    },
  );
}
