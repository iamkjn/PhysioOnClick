import { NoSnippet } from "@/components/no-snippet";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { ContactOptions } from "@/components/contact-options";
import { RequestCollapse } from "@/components/request-collapse";
import { QuickQueryForm } from "@/components/quick-query-form";
import { VisitRequestForm } from "@/components/visit-request-form";
import { APPOINTMENT_HOURS } from "@/lib/appointment-hours";
import { FREE_CHAT_SHORT, LANGUAGES_LINE } from "@/lib/free-chat";
import { HOME_VISIT_PRICE_NOTE, homeVisitPrices, PAYMENT_CHOICE_EYEBROW, PAYMENT_CHOICE_SHORT } from "@/lib/home-visit-pricing";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import { founder } from "@/lib/site-data";

const TITLE = "Request a physiotherapy appointment";
const DESCRIPTION = `Tell us when suits you; ${founder.name}, HCPC-registered physiotherapist, will call to confirm a home visit or video appointment. ${PAYMENT_CHOICE_SHORT}`;

export const metadata: Metadata = {
  title: "Request an Appointment | PhysioOnClick",
  description: DESCRIPTION,
  alternates: { canonical: "/request-visit" },
  // A form, not content: kept out of search results. The home-visits page ranks instead.
  robots: { index: false, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/request-visit",
    type: "website",
    siteName: "PhysioOnClick",
    locale: "en_GB",
    images: [{ url: "/og-home-visits.png", width: 1200, height: 630, alt: "PhysioOnClick home physiotherapy in Glasgow" }],
  },
};

export default function RequestVisitPage() {
  return (
    <div className="site-shell">
      <section className="page-section request-page">
        {/* Most people arrive here cold from a post, so: who, what it costs and
            the easiest ways to ask come before the full form. */}
        <div className="request-intro">
          <span className="eyebrow">{PAYMENT_CHOICE_EYEBROW}</span>
          <h1>Request an appointment</h1>
          <div className="visit-request-physio">
            <Image
              src="/images/shivaliba-zala-portrait.webp"
              alt={`${founder.name}, HCPC-registered physiotherapist`}
              width={120}
              height={160}
              className="visit-request-photo"
              priority
            />
            <div>
              <strong>{founder.name}</strong>
              <p className="muted">HCPC-registered physiotherapist. Home visits across Glasgow and nearby.</p>
              <p className="visit-request-free-chat">
                <strong>{FREE_CHAT_SHORT}.</strong> {LANGUAGES_LINE}.
              </p>
              <p>
                Home visits <NoSnippet>{homeVisitPrices.initial}</NoSnippet>. {HOME_VISIT_PRICE_NOTE}
              </p>
            </div>
          </div>
        </div>
        {/* Phones: the forms come first and this sits under them (CSS order). */}
        <div className="request-contact">
          <ContactOptions topic="home-visit" source="request_visit_page" />
        </div>
        <div className="request-layout request-layout--callback-first">
          <div className="request-col">
            <h2>Ask us to call you</h2>
            <p>Leave your name and number. We usually call within a day.</p>
            <div className="request-card request-card--quick">
              <QuickQueryForm offerFreeChat />
            </div>
          </div>
          <div className="request-col">
            <h2>Or send a full request</h2>
            <p>A few quick steps. We call you to agree a day and time.</p>
            <RequestCollapse label="Start a full request">
              <div className="request-card">
                <VisitRequestForm source="request_visit_page" />
              </div>
            </RequestCollapse>
          </div>
        </div>
        <div className="request-below">
          <div>
            <h2 className="visit-request-subhead">What happens next</h2>
            <ol className="visit-request-steps" data-contact-source="request_visit_steps">
              <li>
                We call you from <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>, usually within a day, to hear
                what&rsquo;s going on.
              </li>
              <li>We confirm a day and time that suits you, {APPOINTMENT_HOURS.phrase}.</li>
              <li>The visit, then your exercise plan with pictures, online and printed.</li>
              <li>
                Pay before or after your session, whichever suits you: online when you book, or for a home visit in cash or by secure link afterwards. A home visit is{" "}
                <NoSnippet>{homeVisitPrices.initial}</NoSnippet> for the first visit (about an hour) and{" "}
                <NoSnippet>{homeVisitPrices.followUp}</NoSnippet> for follow-ups. {HOME_VISIT_PRICE_NOTE}
              </li>
            </ol>
          </div>
          <p className="visit-request-small muted">
            If someone has had a fall and is hurt, or is suddenly much worse, call 999 or NHS 24 on 111.
          </p>
        </div>
      </section>
    </div>
  );
}
