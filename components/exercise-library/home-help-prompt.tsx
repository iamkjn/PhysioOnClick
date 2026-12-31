"use client";

import Link from "next/link";
import { useState } from "react";

import { useVisitorRegion } from "@/components/region-switch";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { isCoveredPostcode, outwardCode } from "@/lib/home-visit-area";
import { normalisePostcode } from "@/lib/home-visit";
import { PAYMENT_CHOICE_SHORT } from "@/lib/home-visit-pricing";
import { trackGrowthEvent } from "@/lib/growth-tracking";
import { REQUEST_POSTCODE_KEY, visitRequestHrefAbout } from "@/lib/visit-request";

const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/;

/**
 * "Need help at home?" strip near the top of an exercise page, for UK
 * visitors. Most exercise-page readers never reach the booking prompt lower
 * down, so this gives them a one-step route: type a postcode, see whether we
 * visit, ask for a call back. The postcode stays in this browser; only whether
 * it is covered is counted.
 */
export function HomeHelpPrompt({
  exerciseTitle,
  exerciseSlug,
  videoBookingHref,
}: {
  exerciseTitle: string;
  exerciseSlug: string;
  /** Booking link for the video line; the line is left out when not given. */
  videoBookingHref?: string;
}) {
  const region = useVisitorRegion();
  const [postcode, setPostcode] = useState("");
  const normalised = normalisePostcode(postcode.trim());
  const complete = FULL_POSTCODE.test(normalised);
  const covered = complete && isCoveredPostcode(normalised);
  // A postcode we don't visit is pointed at a video appointment, which works anywhere in the UK.
  const outside = complete && !covered;

  if (region !== "uk") return null;

  const href = visitRequestHrefAbout(`${exerciseTitle} (exercise)`);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    trackGrowthEvent("home_postcode_checked", {
      source: "exercise_home_help",
      exercise_slug: exerciseSlug,
      covered: complete ? covered : null,
    });
    if (outside) {
      trackGrowthEvent("visit_request_video_chosen", {
        source: "exercise_home_help",
        exercise_slug: exerciseSlug,
        postcode_district: outwardCode(normalised),
      });
      // A video appointment needs no address, so the postcode is not carried over.
      window.location.assign(`${href}${href.includes("?") ? "&" : "?"}visit=video`);
      return;
    }
    try {
      if (complete) window.sessionStorage.setItem(REQUEST_POSTCODE_KEY, normalised);
    } catch {
      // Storage blocked: the form asks again.
    }
    window.location.assign(href);
  }

  return (
    <aside className="exlib-home-help" aria-label="Need help at home?">
      <p className="exlib-home-help__title">
        <strong>Need help at home?</strong> A physiotherapist can visit you around Glasgow, with nothing to pay to ask.
      </p>
      <form onSubmit={submit} className="exlib-home-help__form">
        <label htmlFor="exlib-home-postcode" className="sr-only">
          Your postcode
        </label>
        <input
          id="exlib-home-postcode"
          autoComplete="postal-code"
          autoCapitalize="characters"
          placeholder="Your postcode"
          maxLength={10}
          value={postcode}
          onChange={(e) => setPostcode(e.target.value)}
        />
        <button className="button primary" type="submit">
          {outside ? "Request a video appointment" : "Ask for a visit"}
        </button>
      </form>
      <p role="status" className="exlib-home-help__status">
        {!complete
          ? `Free to ask. ${PAYMENT_CHOICE_SHORT}`
          : covered
            ? `Yes, we visit ${outwardCode(normalised)}.`
            : `We don't visit ${outwardCode(normalised)} at home, but a video appointment works anywhere in the UK.`}
      </p>
      <p className="exlib-home-help__video">
        <Link
          className="inline-link"
          href="/pricing#home-prices"
          onClick={() => trackGrowthEvent("service_click", { source: "exercise_home_help_prices", exercise_slug: exerciseSlug })}
        >
          See home-visit prices by area
        </Link>
      </p>
      {videoBookingHref ? (
        <p className="exlib-home-help__video">
          Outside Glasgow? Video appointments are available anywhere in the UK.{" "}
          <TrackedBookLink
            className="inline-link"
            href={videoBookingHref}
            serviceSlug="initial-assessment"
            source="exercise-home-help-video"
            growthEvent="exercise_booking_intent"
            growthParams={{ exercise_slug: exerciseSlug, exercise_title: exerciseTitle, booking_context: "exercise_top_video" }}
          >
            Reserve a video appointment
          </TrackedBookLink>
        </p>
      ) : null}
    </aside>
  );
}
