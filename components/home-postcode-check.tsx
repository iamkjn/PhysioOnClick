"use client";

import { useState, type ReactNode } from "react";

import { trackGrowthEvent } from "@/lib/growth-tracking";
import { isCoveredPostcode, outwardCode } from "@/lib/home-visit-area";
import { formatPounds, sessionPricePence } from "@/lib/home-visit-pricing";
import { normalisePostcode } from "@/lib/home-visit";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import { REQUEST_POSTCODE_KEY } from "@/lib/visit-request";

const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/;

/** Homepage "do you visit me?" check. The postcode stays in this browser. */
export function HomePostcodeCheck({ children }: { children?: ReactNode }) {
  const [postcode, setPostcode] = useState("");
  const normalised = normalisePostcode(postcode.trim());
  const complete = FULL_POSTCODE.test(normalised);
  // Answer as soon as the district is typed ("G31 "), not only after the full
  // postcode, so the visitor gets "yes, from £X" while still typing.
  const district = complete ? outwardCode(normalised) : (/^([A-Z]{1,2}\d[A-Z\d]?)\s/.exec(postcode.trimStart().toUpperCase())?.[1] ?? "");
  const known = district !== "";
  const covered = known && isCoveredPostcode(`${district} 0AA`);
  // A postcode we don't visit is pointed at a video appointment, which works anywhere in the UK.
  const outside = known && !covered;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    trackGrowthEvent("home_postcode_checked", {
      source: "home_page",
      covered: complete ? isCoveredPostcode(normalised) : null,
    });
    if (outside) {
      trackGrowthEvent("visit_request_video_chosen", { source: "home_page", postcode_district: district });
      // A video appointment needs no address, so the postcode is not carried over.
      window.location.assign("/book?visit=video");
      return;
    }
    try {
      if (complete) window.sessionStorage.setItem(REQUEST_POSTCODE_KEY, normalised);
    } catch {
      // Storage blocked: the form asks again.
    }
    window.location.assign("/book?visit=home");
  }

  return (
    <section className="page-section simple-section" aria-labelledby="postcode-check-heading">
      <div className="site-shell home-postcode-check">
        <h2 id="postcode-check-heading">Do we visit your home?</h2>
        <form onSubmit={submit}>
          <label htmlFor="home-postcode">Your postcode</label>
          <div className="home-postcode-row">
            <input
              id="home-postcode"
              autoComplete="postal-code"
              autoCapitalize="characters"
              placeholder="G31 4HS"
              maxLength={10}
              value={postcode}
              onChange={(e) => setPostcode(e.target.value)}
            />
            <button className="button primary" type="submit">
              {outside ? "Request a video appointment" : "Reserve your visit"}
            </button>
          </div>
        </form>
        <p role="status" className={covered ? "visit-coverage is-covered" : "visit-coverage"}>
          {!known
            ? "Type your postcode to see if we visit and the price."
            : covered
              ? `Yes, we visit ${district}. First visit ${formatPounds(sessionPricePence("initial-assessment", "home", `${district} 0AA`))}.`
              : `We don't visit ${district} at home, but a video appointment works anywhere in the UK. First appointment ${formatPounds(sessionPricePence("initial-assessment"))}.`}
        </p>
        <p className="visit-request-small">
          Rather talk? Call <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a> or <a href="/request-visit">ask for a call back</a>.
        </p>
        {children}
      </div>
    </section>
  );
}
