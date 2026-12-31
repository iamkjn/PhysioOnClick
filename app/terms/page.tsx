import { NoSnippet } from "@/components/no-snippet";
import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";
import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { EXERCISE_DISCLAIMER } from "@/lib/exercise-disclaimer";
import { HOME_VISIT_AREA_LABEL } from "@/lib/home-visit-area";
import { homeVisitPrices } from "@/lib/home-visit-pricing";

export const metadata: Metadata = withShare({
  alternates: { canonical: "/terms" },
  title: "Terms & Conditions | PhysioOnClick",
  description: "Terms and conditions for using PhysioOnClick's home-visit and video physiotherapy services."
}, "/terms");

// Body text inherits `a { color: inherit; text-decoration: none; }` globally,
// which makes inline links indistinguishable from surrounding copy. Long-form
// legal content needs links to read as links, so mid-paragraph anchors here
// get an explicit accent underline.
const inlineLinkStyle = { color: "var(--primary)", textDecoration: "underline", fontWeight: 600 };

export default function TermsPage() {
  return (
    <div className="site-shell">
      <Reveal direction="up">
      <section className="page-hero page-hero-split">
        <div className="stack">
          <span className="eyebrow">Terms &amp; Conditions</span>
          <h1>Clear terms for a clinical relationship built on trust.</h1>
        </div>
        <div className="page-hero-aside">
          <strong>Last updated</strong>
          <p className="muted">
            <time dateTime="2026-10">October 2026</time>
          </p>
        </div>
      </section>
      </Reveal>

      <section className="page-section two-col">

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Who we are</h2>
          <p>
            PhysioOnClick is operated by Shivaliba Zala, an HCPC registered physiotherapist and CSP member.
            For any queries, contact us at{" "}
            <a href="mailto:hello@physioonclick.co.uk" style={inlineLinkStyle}>hello@physioonclick.co.uk</a>.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Regulation &amp; professional standards</h2>
          <p>
            Care is regulated by the Health and Care Professions Council (HCPC) and delivered in line with
            Chartered Society of Physiotherapy (CSP) standards, including standards for remote and digital
            practice. See our{" "}
            <Link href="/professional-standards" style={inlineLinkStyle}>Professional Standards</Link> page for
            registration, consent, confidentiality, safeguarding, indemnity and complaints.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Nature of the service</h2>
          <p>
            PhysioOnClick provides physiotherapy home visits in the covered area ({HOME_VISIT_AREA_LABEL}), and
            video consultations across the UK. Booking a consultation creates a professional clinical relationship. The standard of care provided
            online is equal to that of an in-person consultation. A lower standard of care is not acceptable
            simply because the interaction is remote.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Geographic scope</h2>
          <p>
            Services are provided to patients physically located in the United Kingdom at the time of
            consultation. Existing patients temporarily abroad (excluding the USA, Australia, and Canada)
            may continue care with prior agreement. If you are unsure whether your location is covered,
            contact us before booking. Home visits are available only in the covered area
            ({HOME_VISIT_AREA_LABEL}); see &ldquo;Home visits (Glasgow area)&rdquo; below.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Home visits (Glasgow area)</h2>
          <p>
            Home visits are offered in {HOME_VISIT_AREA_LABEL}, booked through the same booking flow as
            video appointments. A home visit&rsquo;s price is shown before
            you book (currently <NoSnippet>{homeVisitPrices.initial}</NoSnippet> for an initial assessment and{" "}
            <NoSnippet>{homeVisitPrices.followUp}</NoSnippet> for a follow-up). We no longer sell session packages;
            one you have already bought stays valid on the terms it was sold on.
          </p>
          <p>
            Home visits are available only for postcodes in the area we cover. When you book a home visit
            we ask for your postcode and address, and we check the postcode at that point: a home visit
            cannot be booked for a postcode outside the area we cover.
          </p>
          <ul>
            <li>Please provide a safe, clear space for the session and safe, reasonable access to it.</li>
            <li>For a patient under 18, a parent, guardian or another responsible adult must be present for the whole visit.</li>
            <li>We may rearrange or decline a visit if the address is outside the area we cover, or if we have a genuine concern for safety at the address.</li>
            <li>If we decline or cannot attend a visit for either reason, you can choose a full refund or a new appointment, in line with our Payment &amp; cancellation terms below and the <Link href="/cancellation-policy" style={inlineLinkStyle}>cancellation policy</Link>. Your own cancellations follow the same notice rules as any other appointment.</li>
          </ul>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Limitations of online assessment</h2>
          <p>
            Some clinical presentations require in-person assessment to diagnose or treat safely. If your
            physiotherapist determines that remote consultation is not appropriate for your condition, they
            will advise you accordingly and recommend an alternative pathway.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Payment &amp; cancellation</h2>
          <p>
            Appointments booked online are paid for when you book, through our secure payment provider,
            Stripe. We never see or store your full card details. You can also send us a booking request without
            paying: we contact you to confirm the time, and you pay after your session, by secure
            payment link or, for a home visit, in cash. A requested time is not booked until we confirm it. An appointment booked online is
            confirmed once payment has gone through, and you will receive a receipt by email that you can use for insurance claims.
          </p>
          <p>
            Please give at least 24 hours&apos; notice to cancel or rearrange. Cancellations with enough notice
            are refunded in full; late cancellations and missed appointments are not normally refunded. See our{" "}
            <Link href="/cancellation-policy" style={inlineLinkStyle}>Cancellation &amp; Refund Policy</Link> for
            full details.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Your right to cancel</h2>
          <p>
            Because appointments are booked at a distance, you normally have a 14-day right to cancel under
            the Consumer Contracts Regulations 2013. If you ask us to begin your consultation within that
            period and it is fully carried out, you lose the right to cancel that appointment. This does not
            affect the notice periods in our{" "}
            <Link href="/cancellation-policy" style={inlineLinkStyle}>Cancellation &amp; Refund Policy</Link>.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Data &amp; privacy</h2>
          <p>
            Your personal and clinical data is processed in accordance with UK GDPR and the Data Protection
            Act 2018. See our{" "}
            <Link href="/privacy-policy" style={inlineLinkStyle}>Privacy Policy</Link> for details on what we
            collect, how we use it, and your rights.
          </p>
        </article>

        <article
          id="exercise-and-health-information"
          className="panel stack soft-panel"
          style={{ maxWidth: "70ch", lineHeight: 1.6 }}
        >
          <h2>Use of exercise and health information</h2>
          <p>{EXERCISE_DISCLAIMER}</p>
          <p>
            The exercises, self-check guides, articles and other health information on this site are not a
            substitute for an assessment of your own condition. If you choose to use them without an
            assessment from a physiotherapist, you do so at your own risk. Nothing in these terms limits
            liability that cannot be limited by law.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Indemnity &amp; liability</h2>
          <p>
            Appropriate professional indemnity insurance is held for the physiotherapy services provided.
            Nothing in these terms limits liability for death or personal injury caused by negligence, for
            fraud, or for anything else that cannot be limited in law. Subject to that, we are not liable for
            outcomes arising from information you withhold, from failure to follow advice given, or from use
            of general educational content on this site (see our{" "}
            <Link href="/medical-disclaimer" style={inlineLinkStyle}>Medical Disclaimer</Link>).
          </p>
        </article>

        <article
          id="intellectual-property"
          className="panel stack soft-panel"
          style={{ maxWidth: "70ch", lineHeight: 1.6 }}
        >
          <h2>Intellectual property</h2>
          <p>
            All content on this website is owned by PhysioOnClick and protected by copyright. That includes our{" "}
            <Link href="/exercises" style={inlineLinkStyle}>exercise library</Link>: the exercise descriptions,
            illustrations, self-check guides, condition programmes and downloadable handouts. It also covers our{" "}
            <Link href="/blog" style={inlineLinkStyle}>blog</Link> articles and their images, our{" "}
            <Link href="/services" style={inlineLinkStyle}>service</Link> descriptions and images, and any exercise
            programmes or materials provided to you as part of your care.
          </p>
          <p>
            You may view this content and use it for your own personal care. You may not copy, screenshot,
            download, redistribute, resell or adapt it, in whole or in part. That applies in particular to use in
            professional, clinical, educational or commercial settings, such as handouts for other patients,
            other clinics&apos; websites or apps, courses, or training data for AI systems. Any of these requires
            our prior written permission.
          </p>
          <p>
            Healthcare professionals and organisations who would like to use or license our content can{" "}
            <Link href="/contact" style={inlineLinkStyle}>contact us</Link>. We will ask for unauthorised copies
            to be removed, including by notifying the hosting provider and search engines.
          </p>
          <p id="embedding">
            <strong>Embedding our exercises.</strong> You may embed individual exercises from our{" "}
            <Link href="/exercises" style={inlineLinkStyle}>exercise library</Link> on your website, free of charge,
            using the embed code provided on each exercise page. The code must be used unchanged, including the
            credit link to PhysioOnClick, and must not suggest that we endorse your organisation. Embedded exercises
            remain our content and we may change or withdraw them at any time. This permission covers embedding only;
            any other use described above still needs our written permission.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Complaints</h2>
          <p>
            If you are unhappy with any part of your care, please contact us first at{" "}
            <a href="mailto:hello@physioonclick.co.uk" style={inlineLinkStyle}>hello@physioonclick.co.uk</a>.
            Our full complaints route, including escalation to the HCPC and CSP, is set out on the{" "}
            <Link href="/professional-standards" style={inlineLinkStyle}>Professional Standards</Link> page.
          </p>
        </article>

        {/* Coral background tint (not a border-left stripe) marks this as the
            advisory/emergency callout, per the design system's semantic use
            of --color-coral. */}
        <article className="disclaimer-box stack" style={{ maxWidth: "70ch" }}>
          <h2>Emergency situations</h2>
          <p>
            PhysioOnClick is not an emergency service. If you are experiencing a medical emergency, call
            <strong> 999</strong> immediately. For urgent but non-emergency concerns, contact{" "}
            <strong>NHS 111</strong>.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Governing law</h2>
          <p>
            These terms are governed by the laws of Scotland. Any disputes arising from the use of this
            service are subject to the exclusive jurisdiction of the Scottish courts.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Changes to these terms</h2>
          <p>
            We may update these terms from time to time. Continued use of the service after changes are
            published constitutes acceptance of the updated terms. The date at the top of this page reflects
            the most recent revision.
          </p>
        </article>

      </section>
    </div>
  );
}
