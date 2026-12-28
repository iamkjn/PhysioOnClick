import { isUkVisit } from "@/lib/growth-breakdown";

type Clicky = { event: string; path: string; sessionId?: string; countryCode?: string; countryName?: string; channel?: string; campaign?: string; referrerHost?: string; userAgent?: string; params?: Record<string, unknown> };

/**
 * `book_now_click` is also fired by the "ask for a call-back" buttons (source
 * ends in `_callback`). Those are enquiries, not booking clicks, so the Growth
 * tab counts them separately.
 */
export function isCallbackClick(event: Pick<Clicky, "params">): boolean {
  const source = event.params?.source;
  return typeof source === "string" && /(^|_)callback$|ask_callback$/.test(source);
}

const BOOKING_PATH = /^\/(book|request-visit)(\/|$)/;

/**
 * One day's UK journey, counted in people (sessions), not clicks:
 * visited -> opened the booking page -> started the form -> became an enquiry
 * (request sent, booking confirmed, or a call/WhatsApp/email tap).
 */
export function ukJourney(events: Clicky[]) {
  const ids = (match: (e: Clicky) => boolean) =>
    new Set(events.filter((e) => e.sessionId && isUkVisit(e) && match(e)).map((e) => e.sessionId as string));
  const visited = ids(() => true);
  const opened = ids((e) => e.event === "page_view" && BOOKING_PATH.test(e.path));
  const started = ids((e) => ["visit_request_started", "booking_service_selected", "booking_step_completed"].includes(e.event));
  const sent = ids((e) => e.event === "visit_request_sent" || e.event === "booking_confirmed");
  const tapped = ids((e) => ["call_click", "whatsapp_click", "email_click"].includes(e.event));
  const enquired = new Set([...sent, ...tapped]);
  return [
    { event: "uk_visited", label: "UK people who visited", count: visited.size },
    { event: "uk_opened", label: "Opened the booking page", count: opened.size },
    { event: "uk_started", label: "Started the booking form", count: started.size },
    { event: "uk_enquired", label: "Sent a request or tapped call / WhatsApp / email", count: enquired.size },
  ];
}

/**
 * The same UK journey, one row per place the visitor came from (Facebook,
 * Google, direct...). `channelOf` reads the source from an event, so this file
 * does not depend on how sources are worked out. Biggest source first.
 */
export function ukJourneyBySource(events: Clicky[], channelOf: (e: Clicky) => string) {
  const bySource = new Map<string, Clicky[]>();
  for (const e of events) {
    if (!e.sessionId || !isUkVisit(e)) continue;
    const key = channelOf(e) || "direct";
    (bySource.get(key) ?? bySource.set(key, []).get(key)!).push(e);
  }
  return [...bySource.entries()]
    .map(([channel, list]) => {
      const [visited, opened, started, enquired] = ukJourney(list).map((r) => r.count);
      return { channel, visited, opened, started, enquired };
    })
    .sort((a, b) => b.visited - a.visited);
}

/**
 * UK people per tagged campaign (utm_campaign), with the source they came by.
 * Visits without a campaign tag are left out. Biggest campaign first.
 */
export function ukJourneyByCampaign(events: Clicky[], channelOf: (e: Clicky) => string) {
  const tagged = events.filter((e) => e.campaign);
  const source = new Map<string, string>();
  for (const e of tagged) if (!source.has(e.campaign as string)) source.set(e.campaign as string, channelOf(e));
  return ukJourneyBySource(tagged, (e) => e.campaign as string).map(({ channel, ...counts }) => ({
    campaign: channel,
    source: source.get(channel) ?? "",
    ...counts,
  }));
}
