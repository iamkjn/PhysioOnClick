/**
 * Plain, add-up-able counts for the admin Growth tab: visitors split into UK
 * and other countries, and page views split into groups that sum to the total.
 */

type CountryFields = { countryCode?: string; countryName?: string };
type VisitEvent = CountryFields & { event: string; path: string; sessionId?: string };

export function isUkVisit(event: CountryFields) {
  return event.countryCode === "GB" || event.countryName === "United Kingdom";
}

export function isOtherCountryVisit(event: CountryFields) {
  return Boolean(event.countryName || event.countryCode) && !isUkVisit(event);
}

/** Each person is counted once: UK, another country, or not known. */
export function splitVisitors(events: VisitEvent[]) {
  const people = new Map<string, { uk: boolean; country: string }>();
  for (const event of events) {
    if (!event.sessionId) continue;
    const person = people.get(event.sessionId) ?? { uk: false, country: "" };
    if (isUkVisit(event)) person.uk = true;
    else if (!person.country) person.country = event.countryName || event.countryCode || "";
    people.set(event.sessionId, person);
  }

  const uk = { people: 0, pageViews: 0 };
  const other = { people: 0, pageViews: 0 };
  const unknown = { people: 0, pageViews: 0 };
  const countries = new Map<string, number>();
  for (const person of people.values()) {
    if (person.uk) uk.people += 1;
    else if (person.country) {
      other.people += 1;
      countries.set(person.country, (countries.get(person.country) ?? 0) + 1);
    } else unknown.people += 1;
  }
  for (const event of events) {
    if (event.event !== "page_view") continue;
    const person = event.sessionId ? people.get(event.sessionId) : undefined;
    if (person ? person.uk : isUkVisit(event)) uk.pageViews += 1;
    else if (person ? person.country : isOtherCountryVisit(event)) other.pageViews += 1;
    else unknown.pageViews += 1;
  }

  return {
    uk,
    other,
    unknown,
    otherCountries: [...countries.entries()]
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country)),
  };
}

const PAGE_GROUPS = [
  { key: "exercise", label: "Single exercise pages" },
  { key: "exercise-list", label: "Exercise lists (library, body areas, conditions)" },
  { key: "self-test", label: "Exercise self-tests" },
  { key: "home", label: "Home page" },
  { key: "services", label: "Services and local area pages" },
  { key: "booking", label: "Pricing, booking and request a visit" },
  { key: "guides", label: "Guides and blog" },
  { key: "other", label: "Other pages" },
] as const;

export type PageGroup = (typeof PAGE_GROUPS)[number]["key"];

export function pageGroup(path: string): PageGroup {
  const [first, second] = path.split("/").filter(Boolean);
  if (!first) return "home";
  if (first === "exercises") {
    if (second === "tests") return "self-test";
    return !second || second === "area" || second === "for" ? "exercise-list" : "exercise";
  }
  if (["pricing", "book", "request-visit", "pay"].includes(first)) return "booking";
  if (["guides", "blog", "how-online-physiotherapy-works"].includes(first)) return "guides";
  if (first === "services" || first === "locations" || /glasgow|home-visits|physiotherapy-for|scotland/.test(first)) {
    return "services";
  }
  return "other";
}

export function isExercisePage(path: string) {
  return ["exercise", "exercise-list", "self-test"].includes(pageGroup(path));
}

export function pageBreakdown(events: { event: string; path: string }[]) {
  const counts = new Map<PageGroup, number>();
  let total = 0;
  let exercise = 0;
  for (const event of events) {
    if (event.event !== "page_view") continue;
    const group = pageGroup(event.path);
    counts.set(group, (counts.get(group) ?? 0) + 1);
    total += 1;
    if (isExercisePage(event.path)) exercise += 1;
  }
  return {
    total,
    exercise,
    elsewhere: total - exercise,
    rows: PAGE_GROUPS.map((group) => ({ ...group, count: counts.get(group.key) ?? 0 })).filter((row) => row.count > 0),
  };
}
