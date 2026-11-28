"use client";

import Link from "next/link";
import { useState } from "react";

import { homeVisitTownPath } from "@/lib/home-visit-towns";
import { locationAreaPath, searchLocations } from "@/lib/locations";
import { VISIT_REQUEST_PATH } from "@/lib/visit-request";

/** "Search your area" box on /locations. Runs entirely in the browser. */
export function LocationSearch() {
  const [query, setQuery] = useState("");
  const matches = searchLocations(query);
  const asked = query.trim().length >= 2;

  return (
    <div className="location-search">
      <label htmlFor="location-search">Search your town or postcode</label>
      <input
        id="location-search"
        type="search"
        placeholder="e.g. Paisley or G31 4HS"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div role="status">
        {matches.length > 0 ? (
          <ul className="location-results">
            {matches.map(({ place, area }) => (
              <li key={`${area.slug}-${place.name}`}>
                <Link href={place.townSlug ? homeVisitTownPath(place.townSlug) : locationAreaPath(area.slug)}>
                  <strong>{place.name}</strong>
                  <span>
                    {place.districts.join(", ")} &middot; {area.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : asked ? (
          <p className="location-no-match">
            We couldn&rsquo;t find that one in our list.{" "}
            <Link className="inline-link" href={VISIT_REQUEST_PATH}>Ask us about your address</Link> and we&rsquo;ll talk
            through the options.
          </p>
        ) : null}
      </div>
    </div>
  );
}
