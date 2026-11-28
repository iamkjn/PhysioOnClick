import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { locationAreaImage, locationAreaPath, type LocationArea } from "@/lib/locations";

/** Picture cards for the areas, on /locations and under each area page. */
export function LocationCards({ areas }: { areas: LocationArea[] }) {
  return (
    <ul className="location-grid">
      {areas.map((area) => (
        <li key={area.slug}>
          <Link className="location-card" href={locationAreaPath(area.slug)}>
            {/* Decorative here: the card's text already names the area. */}
            <img src={locationAreaImage(area.slug)} alt="" width={800} height={450} loading="lazy" />
            <span className="location-card-body">
              <span>
                <strong>{area.name}</strong>
                <span>{area.places.slice(0, 3).map((p) => p.name).join(" · ")}</span>
              </span>
              <ArrowRight aria-hidden="true" size={18} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
