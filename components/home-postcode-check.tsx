"use client";

import { useState } from "react";

import { trackGrowthEvent } from "@/lib/growth-tracking";
import { isCoveredPostcode, outwardCode } from "@/lib/home-visit-area";
import { formatPounds, sessionPricePence } from "@/lib/home-visit-pricing";
import { normalisePostcode } from "@/lib/home-visit";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import { REQUEST_POSTCODE_KEY, VISIT_REQUEST_PATH } from "@/lib/visit-request";

const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/;

/** Homepage "do you visit me?" check. The postcode stays in this browser. */
export function HomePostcodeCheck() {
  const [postcode, setPostcode] = useState("");
  const normalised = normalisePostcode(postcode.trim());
  const complete = FULL_POSTCODE.test(normalised);
  // Answer as soon as the district is typed ("G31 "), not only after the full
  // postcode, so the visitor gets "yes, from £X" while still typing.
  const district = complete ? outwardCode(normalised) : (/^([A-Z]{1,2}\d[A-Z\d]?)\s/.exec(postcode.trimStart().toUpperCase())?.[1] ?? "");
  const known = district !== "";
  const covered = known && isCoveredPostcode(`${district} 0AA`);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    trackGrowthEvent("home_postcode_checked", {
      source: "home_page",
      covered: complete ? isCoveredPostcode(normalised) : null,
    });
    try {
      if (complete) window.sessionStorage.setItem(REQUEST_POSTCODE_KEY, normalised);
    } catch {
      // Storage blocked: the form asks again.
    }
    window.location.assign(VISIT_REQUEST_PATH);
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
              Ask for a home visit
            </button>
          </div>
        </form>
        <p role="status" className={covered ? "visit-coverage is-covered" : "visit-coverage"}>
          {!known
            ? "No payment to send a request."
            : covered
              ? `Yes, we visit ${district}. First visit ${formatPounds(sessionPricePence("initial-assessment", "home", `${district} 0AA`))}.`
              : `Ask us about ${district} and we'll talk through the options.`}
        </p>
        <p className="visit-request-small">
          Rather talk? Call <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>.
        </p>
      </div>
    </section>
  );
}
