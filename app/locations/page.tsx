import type { Metadata } from "next";
import Link from "next/link";

import { LocationCards } from "@/components/location-cards";
import { LocationSearch } from "@/components/location-search";
import { NoSnippet } from "@/components/no-snippet";
import { Reveal } from "@/components/reveal";
import { APPOINTMENT_HOURS } from "@/lib/appointment-hours";
import { homeVisitPrices } from "@/lib/home-visit-pricing";
import { locationAreaImage, locationAreas } from "@/lib/locations";
import { breadcrumbs } from "@/lib/structured-data";
import { VISIT_REQUEST_PATH } from "@/lib/visit-request";

export const metadata: Metadata = {
  title: "Areas We Cover for Physio Home Visits | PhysioOnClick",
  description:
    "Physiotherapy home visits across Glasgow, Lanarkshire, Renfrewshire, Ayrshire, Forth Valley, West Lothian and West Fife. Search your town or postcode.",
  alternates: { canonical: "/locations" },
};

export default function LocationsPage() {
  return (
    <div className="site-shell">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Areas we cover", path: "/locations" },
            ]),
          ),
        }}
      />

      <section className="page-hero page-hero-split">
        <div className="stack">
          <span className="eyebrow">Home visits across central Scotland</span>
          <h1>Areas we cover</h1>
          <p className="lead">
            A Glasgow-based, HCPC registered physiotherapist comes to your home, {APPOINTMENT_HOURS.phrase}. Home
            visits are <NoSnippet>{homeVisitPrices.initial}</NoSnippet>.
          </p>
          <LocationSearch />
        </div>
        <img
          className="location-art"
          src={locationAreaImage("home-visits")}
          alt="Illustration of a car on its way to a house for a home visit, with hills behind"
          width={800}
          height={450}
          fetchPriority="high"
        />
      </section>

      <Reveal direction="up">
        <section className="page-section stack">
          <h2>Browse by area</h2>
          <LocationCards areas={locationAreas} />
          <p>
            Outside these areas? <Link className="inline-link" href={VISIT_REQUEST_PATH}>Ask us about your address</Link>,
            or see <Link className="inline-link" href="/online-physiotherapy-scotland">video physiotherapy</Link>, which
            works anywhere in the UK.
          </p>
          <p>
            <Link className="inline-link" href="/physiotherapy-home-visits-glasgow">
              What happens at a home visit and how to prepare
            </Link>
          </p>
        </section>
      </Reveal>

      <Reveal direction="up">
        <section className="simple-cta-band" id="book">
          <div className="site-shell simple-cta-inner">
            <span className="eyebrow">Ready to book?</span>
            <h2>Book a physiotherapy home visit</h2>
            <p>Leave your name and number and we&rsquo;ll call you to arrange a time, or choose a time and pay online.</p>
            <div className="button-row" style={{ justifyContent: "center" }}>
              <Link className="button secondary cta-white" href={VISIT_REQUEST_PATH}>
                Ask for a home visit
              </Link>
              <Link className="button inverted" href="/book?pay=online&visit=home">
                Choose your own time and pay now
              </Link>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
