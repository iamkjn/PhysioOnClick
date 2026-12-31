import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";
import Link from "next/link";

import { Reveal } from "@/components/reveal";

export const metadata: Metadata = withShare({
  alternates: { canonical: "/privacy-policy" },
  title: "Privacy Policy | PhysioOnClick",
  description: "How PhysioOnClick collects, stores and uses your personal and clinical data in line with UK GDPR and the Data Protection Act 2018."
}, "/privacy-policy");

// Body text inherits `a { color: inherit; text-decoration: none; }` globally,
// which makes inline links indistinguishable from surrounding copy. Long-form
// legal content needs links to read as links, so mid-paragraph anchors here
// get an explicit accent underline.
const inlineLinkStyle = { color: "var(--primary)", textDecoration: "underline", fontWeight: 600 };

export default function PrivacyPolicyPage() {
  return (
    <div className="site-shell">
      <Reveal direction="up">
        <section className="page-hero page-hero-split">
          <div className="stack">
            <span className="eyebrow">Privacy policy</span>
            <h1>GDPR-conscious handling of patient and website data.</h1>
          </div>
          <div className="page-hero-aside">
            <strong>Last updated</strong>
            <p className="muted">
              <time dateTime="2026-11">November 2026</time>
            </p>
          </div>
        </section>
      </Reveal>

      <section className="page-section two-col">

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Who we are</h2>
          <p>
            PhysioOnClick is operated by Shivaliba Zala (trading as PhysioOnClick), the data controller for
            all personal data collected through this website and associated services. We are registered with
            the Information Commissioner&apos;s Office (ICO) as a data controller, registration reference
            ZC258927. Contact:{" "}
            <a href="mailto:hello@physioonclick.co.uk" style={inlineLinkStyle}>hello@physioonclick.co.uk</a>.
          </p>
          <p>
            This policy explains how we collect, use, store and protect your personal data in line with the
            UK General Data Protection Regulation (UK GDPR) and the Data Protection Act 2018.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>What data we collect</h2>
          <p>We collect the following categories of personal data:</p>
          <ul>
            <li><strong>Contact details:</strong> name, email address, phone number</li>
            <li><strong>Appointment data:</strong> preferred dates, times, and service type</li>
            <li><strong>Booking requests:</strong> what you want help with, how soon, your preferred date and time of day, your date of birth and gender, your postcode, town and address line for a home visit, any notes you add and, if you choose to give them, an emergency contact&rsquo;s name and phone number. We use these to call you back, arrange the visit and care for you safely. Please let your emergency contact know you have given us their details</li>
            <li><strong>Clinical information:</strong> condition notes, session records, progress data, and exercise assignments entered through the patient portal</li>
            <li><strong>Home address (home visits only):</strong> the address line and postcode, collected only if you book a home visit. We use it to attend your appointment and to check that it is within the area we cover. We do not ask for it for video appointments</li>
            <li><strong>Dependant details:</strong> where you manage care for a child or another person, the details you add for them</li>
            <li><strong>Enquiry &amp; chat content:</strong> messages you send through the contact form and the on-site chat assistant</li>
            <li><strong>Payment:</strong> payment is taken online through Stripe, either when you book or, for a booking request, after your session. A home visit can also be paid in cash, which we record against your account. We receive confirmation of payment, the amount and your billing name and email, but we never see or store your full card details</li>
            <li><strong>Movement check (optional):</strong> if you use the camera-based movement check in the patient portal, your video is processed on your own device only and is never recorded, uploaded or stored. We save only the resulting movement scores to your record</li>
            <li><strong>Website visit statistics (our own):</strong> the pages you open and buttons you use (for example &ldquo;Reserve your time&rdquo;), your type of device, the site or app you came from (for example Google or Facebook), and an approximate location: your country, town or region and, in the UK, the first half of the postcode (such as G72). The location is worked out from your internet connection, so it is often only roughly right. On mobile networks and VPNs we record only that the connection was of that kind, and no town. We keep a random visitor ID in your browser so each visitor is counted once. We do not store your IP address or full postcode, and we do not use these statistics to identify you. If you choose &ldquo;Reject analytics&rdquo; on the cookie banner, we stop recording them for your browser</li>
            <li><strong>Google Analytics usage data:</strong> pages visited and session activity, collected anonymously only where you have accepted analytics cookies</li>
          </ul>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Special category (health) data</h2>
          <p>
            Clinical and condition information is &ldquo;special category&rdquo; data under Article 9 of the UK
            GDPR and is given additional protection. We process it under{" "}
            <strong>Article 9(2)(h)</strong> — the provision of health care and treatment by a registered
            health professional bound by a duty of professional confidentiality (HCPC-registered
            physiotherapy). We only collect the health information needed to assess and treat you safely.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Lawful basis for processing</h2>
          <ul>
            <li><strong>Contract performance (Art 6(1)(b)):</strong> processing your name, email, and appointment details to deliver the service you have booked</li>
            <li><strong>Legal obligation (Art 6(1)(c)):</strong> retaining clinical records for the period required by HCPC standards</li>
            <li><strong>Legitimate interests (Art 6(1)(f)):</strong> maintaining secure systems, communicating about your care, and improving the service, including our own website visit statistics, which show us how the site is used and which areas it reaches. You can switch these off with &ldquo;Reject analytics&rdquo;</li>
            <li><strong>Consent (Art 6(1)(a)):</strong> for optional analytics cookies and any non-essential communications; you may withdraw consent at any time</li>
            <li><strong>Health care (Art 9(2)(h)):</strong> the additional condition for processing your clinical data, as above</li>
          </ul>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Third-party processors</h2>
          <p>Your data is processed by the following third parties on our behalf, under written data-processing terms:</p>
          <ul>
            <li><strong>Cal.com:</strong> used for appointment scheduling; booking data is shared with Cal.com to manage your calendar appointment. For a home visit this includes the visit address you give us</li>
            <li><strong>Cloudflare:</strong> hosts and protects this website; it processes technical data such as your IP address to deliver pages securely and block abuse, and tells us the approximate location of each visit (country, town or region and UK postcode area) for our visit statistics. We do not receive or keep your IP address for this</li>
            <li><strong>Google Analytics:</strong> anonymous usage statistics, loaded only after you accept analytics cookies</li>
            <li><strong>Google Calendar / Google Meet:</strong> used to create appointment events and video consultation links; attendee details (name, email) are shared with Google to generate the meeting link</li>
            <li><strong>Google Firebase:</strong> Authentication, Firestore database and Storage, used to store account, appointment, and clinical data securely</li>
            <li><strong>Google Gemini:</strong> powers the on-site chat assistant; the content of your chat messages is processed to generate replies</li>
            <li><strong>Ideal Postcodes:</strong> when you look up a home-visit address, the postcode you enter (and the address you choose) is sent to Ideal Postcodes to list the addresses at that postcode. It is used only to answer that lookup.</li>
            <li><strong>Resend:</strong> sends transactional emails such as sign-in links and enquiry notifications. For a home visit, our payment receipt email includes the visit address</li>
            <li><strong>Stripe:</strong> processes your online payment and holds your card details securely; we never see your full card number. For a home visit, the visit address is also recorded against your payment so the booking can be completed once you have paid</li>
            <li><strong>Trustpilot:</strong> after a completed session we may share your name, email and a booking reference with Trustpilot so it can invite you to leave an independent review. Leaving a review is entirely optional</li>
          </ul>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>International data transfers</h2>
          <p>
            Some of our processors (including Google, Cal.com, Stripe, Trustpilot and Cloudflare) may store or process data on servers
            outside the UK. Where data is transferred outside the UK, it is protected by appropriate
            safeguards — the UK International Data Transfer Agreement or Addendum, UK adequacy regulations,
            or Standard Contractual Clauses — so your data receives an equivalent level of protection.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Automated decision-making</h2>
          <p>
            We do not make decisions about your care by solely automated means. The on-site chat assistant
            provides general information and helps you navigate the service; it does not diagnose, and it
            does not replace assessment by your physiotherapist. All clinical decisions are made by a
            registered professional.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Children&apos;s data</h2>
          <p>
            Where physiotherapy is provided to a child, their data is entered and managed by a parent or
            guardian with parental responsibility, who provides consent on the child&apos;s behalf. We hold
            children&apos;s clinical records to the same standard and retention period as any other patient.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Data retention</h2>
          <ul>
            <li><strong>Adult clinical records:</strong> retained for 8 years from the date of last contact, in line with HCPC record-keeping standards</li>
            <li><strong>Children&apos;s clinical records:</strong> retained until the patient&apos;s 25th birthday (or 26th if the last entry was made at age 17)</li>
            <li><strong>Appointment and contact enquiries:</strong> retained for 12 months after the last interaction</li>
            <li><strong>Home visit address:</strong> held in our database in your booking record and payment record, and kept for 12 months after the last interaction, as for appointment enquiries above. Where the address is recorded in your clinical notes, it is kept with your clinical record (8 years for adults). Stripe and our booking calendar provider keep their own copies under their own retention policies</li>
            <li><strong>Saved addresses:</strong> addresses you save to your address book are kept until you delete them or close your account. Past bookings keep their own copy of the visit address.</li>
            <li><strong>Website visit statistics:</strong> deleted automatically 2 years after the visit. They contain no names or contact details</li>
          </ul>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>How we keep your data secure</h2>
          <p>
            Access to clinical records is restricted and authenticated. Data is transmitted over encrypted
            (HTTPS) connections and held with reputable providers that maintain their own security controls.
            If a personal data breach occurs that is likely to result in a risk to your rights, we will
            report it to the ICO within 72 hours and notify you where required.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Your rights</h2>
          <p>Under UK GDPR you have the right to:</p>
          <ul>
            <li><strong>Access</strong> the personal data we hold about you</li>
            <li><strong>Rectification</strong> of inaccurate data</li>
            <li><strong>Erasure</strong> of your data where there is no legal obligation to retain it</li>
            <li><strong>Restriction</strong> of processing in certain circumstances</li>
            <li><strong>Data portability:</strong> receive your data in a structured, machine-readable format</li>
            <li><strong>Object</strong> to processing based on legitimate interests</li>
            <li><strong>Withdraw consent</strong> at any time, where processing is based on consent (this does not affect processing already carried out)</li>
          </ul>
          <p>To exercise any of these rights, email{" "}
            <a href="mailto:hello@physioonclick.co.uk" style={inlineLinkStyle}>hello@physioonclick.co.uk</a>.
            We will respond within one month.
          </p>
        </article>

        <article className="panel stack" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Cookies</h2>
          <p>
            We use <strong>essential cookies</strong> to run the site and keep you signed in — these are
            required for the service to work and do not need consent. We also use{" "}
            <strong>optional analytics cookies</strong> (Google Analytics) to understand how the site is
            used; these are only set after you choose &ldquo;Accept all&rdquo; on the cookie banner, and are
            disabled by default. We do not use advertising or third-party marketing cookies. You can change
            your choice at any time by clearing this site&apos;s data in your browser, which will show the
            banner again. Our own visit statistics use a random visitor ID kept in your browser&apos;s local
            storage rather than a cookie; choosing &ldquo;Reject analytics&rdquo; switches them off and deletes
            that ID.
          </p>
        </article>

        <article className="panel stack soft-panel" style={{ maxWidth: "70ch", lineHeight: 1.6 }}>
          <h2>Complaints</h2>
          <p>
            If you have concerns about how we handle your data, please contact us first at{" "}
            <a href="mailto:hello@physioonclick.co.uk" style={inlineLinkStyle}>hello@physioonclick.co.uk</a>.
            You also have the right to complain to the Information Commissioner&apos;s Office (ICO) at{" "}
            <a href="https://ico.org.uk" target="_blank" rel="noopener noreferrer" style={inlineLinkStyle}>
              ico.org.uk
              <span className="sr-only"> (opens in a new tab)</span>
            </a>.
          </p>
          <p>
            For concerns about clinical care or professional conduct, see our{" "}
            <Link href="/professional-standards" style={inlineLinkStyle}>Professional Standards</Link> page.
          </p>
        </article>

      </section>
    </div>
  );
}
