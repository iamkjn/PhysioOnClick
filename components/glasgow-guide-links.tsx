import Link from "next/link";

import { TrackedContentLink } from "@/components/tracked-content-link";

/**
 * One short "where next" block shared by the Glasgow pages. Each Glasgow page
 * targets a different search (the main page, home visits, the area list), so
 * they link to each other with different anchor text and all point to the
 * price table, instead of competing for the same words.
 */
export function GlasgowGuideLinks({ current }: { current: "main" | "home-visits" | "areas" }) {
  return (
    <section className="page-section stack" aria-labelledby="glasgow-guide-links-title">
      <h2 id="glasgow-guide-links-title">Plan your Glasgow physio visit</h2>
      <ul className="stack">
        <li>
          <TrackedContentLink
            href="/pricing#home-prices"
            event="service_click"
            params={{ source: `glasgow_guide_${current}_prices` }}
          >
            See home-visit prices for your area
          </TrackedContentLink>
        </li>
        {current !== "main" ? (
          <li><Link href="/glasgow-physiotherapist">Physiotherapist in Glasgow: home visits or video</Link></li>
        ) : null}
        {current !== "home-visits" ? (
          <li><Link href="/physiotherapy-home-visits-glasgow">What happens at a physio home visit in Glasgow</Link></li>
        ) : null}
        {current !== "areas" ? (
          <li><Link href="/locations">Towns and postcodes we visit</Link></li>
        ) : null}
        <li><Link href="/online-physiotherapy-scotland">Not in our area? Video appointments anywhere in the UK</Link></li>
      </ul>
    </section>
  );
}
