import { beforeEach, describe, expect, it, vi } from "vitest";

const calendar = vi.hoisted(() => ({ getBusy: vi.fn(), createEvent: vi.fn(), deleteEvent: vi.fn(), googleCalendarConfig: vi.fn() }));
vi.mock("@/lib/google-calendar", () => calendar);

const db = vi.hoisted(() => ({ commit: vi.fn(), add: vi.fn(), created: [] as string[], deleted: [] as string[] }));
vi.mock("@/lib/firebase-admin", () => ({
  FieldValue: { serverTimestamp: () => "now" },
  isAlreadyExistsError: (e: unknown) => e instanceof Error && e.message === "exists",
  getAdminDb: () => ({
    collection: (name: string) => ({
      doc: (id: string) => `${name}/${id}`,
      where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }) }),
      add: db.add,
    }),
    batch: () => ({
      create(ref: string) { db.created.push(ref); },
      delete(ref: string) { db.deleted.push(ref); },
      commit: db.commit,
    }),
  }),
}));

const mail = vi.hoisted(() => ({ sendAppointmentEmail: vi.fn() }));
vi.mock("@/lib/emails/appointment-email", () => mail);

import { createNativeBooking, isNativeBookingUid, lockIds } from "@/lib/native-booking";

const config = { clientId: "a", clientSecret: "b", refreshToken: "c", calendarId: "primary" };
const tomorrowPlus = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const input = {
  service: "initial-assessment" as const,
  visitType: "video" as const,
  startISO: `${tomorrowPlus}T12:00:00.000Z`,
  name: "Test Person",
  email: "test@example.com",
  phone: "07000000000",
};

beforeEach(() => {
  vi.clearAllMocks();
  db.created.length = 0;
  db.deleted.length = 0;
  db.commit.mockResolvedValue(undefined);
  db.add.mockResolvedValue({});
  calendar.getBusy.mockResolvedValue({ ok: true, value: [] });
  calendar.createEvent.mockResolvedValue({ ok: true, value: { eventId: "evt1", meetUrl: "https://meet.google.com/x" } });
});

describe("lockIds", () => {
  it("covers every half hour, so overlapping bookings collide", () => {
    const hour = lockIds("2027-01-04T10:00:00.000Z", 60);
    const half = lockIds("2027-01-04T10:30:00.000Z", 30);
    expect(hour).toHaveLength(2);
    expect(hour).toContain(half[0]);
  });
});

describe("createNativeBooking", () => {
  it("locks, creates the event, then writes an unpaid booking", async () => {
    const result = await createNativeBooking(input, config);
    expect(result).toEqual({ ok: true, uid: "gcal_evt1", meetingUrl: "https://meet.google.com/x" });
    expect(db.created).toHaveLength(2);
    expect(db.add.mock.calls[0][0]).toMatchObject({ calBookingUid: "gcal_evt1", paid: false, paymentDue: "after_session", status: "upcoming" });
  });

  it("emails the patient the arranged appointment, priced by the home postcode", async () => {
    await createNativeBooking({ ...input, visitType: "home", homeVisitAddress: "1 High Street, FK8 1AA" }, config);
    expect(mail.sendAppointmentEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "test@example.com", price: "£110", paid: false, visitType: "home" }),
    );
  });

  it("refuses a busy time without locking or creating anything", async () => {
    calendar.getBusy.mockResolvedValue({ ok: true, value: [{ start: `${tomorrowPlus}T11:30:00Z`, end: `${tomorrowPlus}T12:30:00Z` }] });
    expect(await createNativeBooking(input, config)).toMatchObject({ ok: false, status: 409 });
    expect(db.created).toHaveLength(0);
    expect(calendar.createEvent).not.toHaveBeenCalled();
  });

  it("refuses when another patient holds the lock", async () => {
    db.commit.mockRejectedValueOnce(new Error("exists"));
    expect(await createNativeBooking(input, config)).toMatchObject({ ok: false, status: 409 });
    expect(calendar.createEvent).not.toHaveBeenCalled();
  });

  it("releases the locks if Google fails", async () => {
    calendar.createEvent.mockResolvedValue({ ok: false, status: 502, error: "x" });
    expect(await createNativeBooking(input, config)).toMatchObject({ ok: false, status: 502 });
    expect(db.deleted).toHaveLength(2);
  });

  it("removes the event and locks if saving the record fails", async () => {
    db.add.mockRejectedValue(new Error("boom"));
    expect(await createNativeBooking(input, config)).toMatchObject({ ok: false, status: 502 });
    expect(calendar.deleteEvent).toHaveBeenCalledWith("evt1", config);
    expect(db.deleted).toHaveLength(2);
  });
});

describe("payment state", () => {
  it("marks nothing due later when Stripe already took the money", async () => {
    await createNativeBooking({ ...input, prepaid: true, phone: undefined }, config);
    expect(db.add.mock.calls[0][0]).not.toHaveProperty("paymentDue");
    expect(db.add.mock.calls[0][0]).toMatchObject({ durationMinutes: 60, startISO: input.startISO });
  });

  it("only treats gcal_ ids as Google bookings", () => {
    expect(isNativeBookingUid("gcal_abc")).toBe(true);
    expect(isNativeBookingUid("abc123")).toBe(false);
  });
});
