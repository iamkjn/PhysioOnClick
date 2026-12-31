import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";

import { founder } from "@/lib/site-data";
import { medicalImagePlaceholder } from "@/lib/image-placeholders";
import { Reveal } from "@/components/reveal";
import { breadcrumbs, personRef } from "@/lib/structured-data";
import { LANGUAGES_LINE } from "@/lib/free-chat";
import { PRACTICE_EMAIL, PRACTICE_PHONE } from "@/lib/practice-contact";

export const metadata: Metadata = withShare({
  alternates: { canonical: "/about" },
  title: "Shivaliba Zala, Glasgow Physiotherapist | PhysioOnClick",
  description: "Meet Shivaliba Zala, HCPC registered physiotherapist: home visits around Glasgow and video appointments UK-wide."
}, "/about");

const specialisms = [
  {
    slug: "msk-physiotherapy",
    title: "MSK Physiotherapy",
    text: "Assessment and rehab for back, neck, shoulder, knee, tendon and muscle pain.",
    detail: "Joint, tendon, spine and muscle rehabilitation"
  },
  {
    slug: "arthroplasty-rehabilitation",
    title: "Arthroplasty Rehabilitation",
    text: "Expert in total knee and hip replacement recovery, guiding patients from surgery to full function.",
    detail: "TKR, THR and structured orthopaedic progression"
  },
  {
    slug: "neurological-rehabilitation",
    title: "Neurological Rehabilitation",
    text: "Evidence-based treatment for stroke, Parkinson's disease and multiple sclerosis.",
    detail: "Mobility, gait confidence and functional recovery"
  },
  {
    slug: "paediatric-physiotherapy",
    title: "Paediatric Physiotherapy",
    text: "Gentle, effective physiotherapy for children with developmental and musculoskeletal conditions.",
    detail: "Play-based movement support and family-led rehab"
  },
  {
    slug: "sports-tendon-rehabilitation",
    title: "Sports & Tendon Rehabilitation",
    text: "Progressive loading, pacing and return-to-activity planning for tendon pain and sports injuries.",
    detail: "Strength, load management and return-to-sport"
  },
  {
    slug: "research-and-innovation",
    title: "Research & Innovation",
    text: "MSc thesis on VR versus traditional exercise, combining clinical rigour with innovative approaches.",
    detail: "EMG, motion analysis and rehab technology insight"
  }
];

const highlights = [
  "More than 6 years of clinical physiotherapy experience",
  "NHS Tayside placement and orthopaedic rehab exposure",
  "NHS Lothian observership experience",
  "Home visits around Glasgow, video across the UK",
  "Evidence-based approach with calm, practical treatment planning"
];

export default function AboutPage() {
  return (
    <div className="site-shell">
      {/* The full Person entity now lives once in app/layout.tsx (see
          lib/structured-data.ts); this page just points at it by @id so
          Google's structured-data parser merges the two <script> blocks
          instead of seeing two competing Person nodes. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        mainEntity: personRef(),
        about: personRef()
      }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(
        breadcrumbs([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" }
        ])
      ) }} />
      <section className="simple-page-hero about-page-hero">
        <span>About Shivaliba</span>
        <h1>{founder.name}, HCPC registered physiotherapist in Glasgow</h1>
        <p>
          Clinical physiotherapy with calm communication, structured rehabilitation and evidence-based care. Learn more
          about {founder.name}, the clinical background behind PhysioOnClick and the specialist areas that shape every
          treatment plan.
        </p>
        <div className="button-row">
          <Link className="button primary" href="/request-visit">
            Ask us to call you
          </Link>
          <Link className="button secondary" href="/book">
            Reserve your time
          </Link>
        </div>
      </section>

      <Reveal direction="up">
      <section className="page-section about-overview-grid">
        <article className="about-overview-card">
          <span className="eyebrow">Founder profile</span>
          <h2>{founder.name}</h2>
          <p>
            {founder.name} is an HCPC registered physiotherapist and CSP member with a background spanning
            arthroplasty rehab, neurological rehabilitation, paediatric physiotherapy and rehabilitation technology.
          </p>
          <p>
            Her approach combines clear communication, practical rehabilitation planning and evidence-based clinical
            decision making, delivered as home visits around Glasgow or by video anywhere in the UK.
          </p>
          <p>
            {LANGUAGES_LINE}, so you can talk through what is wrong in the language you are most comfortable with.
          </p>
          <div className="about-highlight-list">
            {highlights.map((item) => (
              <span className="about-highlight-pill" key={item}>
                {item}
              </span>
            ))}
          </div>
        </article>

        <aside className="about-profile-card">
          <div className="about-profile-media">
            <Image
              className="about-profile-image"
              src="/images/shivaliba-zala-portrait.webp"
              alt={`${founder.name}, HCPC registered physiotherapist`}
              width={900}
              height={1200}
            />
          </div>
          <div className="about-profile-body">
            <strong>{founder.name}</strong>
            <p>{founder.location}</p>
            <div className="about-credential-grid">
              {founder.credentials.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
        </aside>
      </section>
      </Reveal>

      <section className="page-section stack">
        <Reveal direction="up">
          <div className="section-heading about-section-heading">
            <h2>Areas of Specialism</h2>
            <p>Focused rehabilitation pathways built around function, confidence and measurable progress.</p>
          </div>
        </Reveal>
        <div className="about-specialism-grid">
          {specialisms.map((item, i) => (
            <Reveal key={item.slug} direction="up" delay={i * 75}>
            <article className="about-specialism-card">
              <Image
                className="about-specialism-image"
                src={`/images/specialisms/${item.slug}.webp`}
                alt={item.title}
                width={1800}
                height={1040}
                placeholder="blur"
                blurDataURL={medicalImagePlaceholder}
              />
              <div className="about-specialism-body">
                <span className="about-specialism-detail">{item.detail}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </article>
            </Reveal>
          ))}
        </div>
      </section>

      <Reveal direction="up">
      <section className="about-story-band">
        <div className="about-story-copy">
          <span className="eyebrow">Clinical background</span>
          <h2>From movement analysis research to practical rehab that patients can actually follow.</h2>
          <p>
            Shivaliba&apos;s background includes NHS Tayside placement experience, NHS Lothian observership experience,
            EMG and motion analysis research, and an MSc in Orthopaedic & Rehabilitation Technology from the University
            of Dundee. That combination helps PhysioOnClick balance clinical rigour with clear, realistic rehabilitation
            plans.
          </p>
        </div>
        <div className="about-story-stats">
          <div className="about-stat-card">
            <strong>6+</strong>
            <span>Years of experience</span>
          </div>
          <div className="about-stat-card">
            <strong>MSc</strong>
            <span>Orthopaedic & Rehabilitation Technology</span>
          </div>
          <div className="about-stat-card">
            <strong>NHS</strong>
            <span>Tayside placement experience</span>
          </div>
          <div className="about-stat-card">
            <strong>NHS</strong>
            <span>Lothian observership experience</span>
          </div>
          <div className="about-stat-card">
            <strong>Home visits</strong>
            <span>Around Glasgow, or by video UK-wide</span>
          </div>
        </div>
      </section>
      </Reveal>

      <Reveal direction="up">
      <section className="page-section stack">
        <h2>PhysioOnClick at a glance</h2>
        <p>
          PhysioOnClick is a physiotherapy service run by {founder.name}, an HCPC-registered chartered physiotherapist
          based in Glasgow. We visit patients at home across Glasgow and about an hour around it, seven days a week,
          9am to 9pm, and offer video appointments anywhere in the UK. {LANGUAGES_LINE}. We help with stroke, Parkinson&apos;s, MS and
          FND rehab, recovery after surgery, back, neck and joint pain, and balance. You can contact us on {PRACTICE_PHONE}{" "}
          or {PRACTICE_EMAIL}.
        </p>
      </section>
      </Reveal>

      <Reveal direction="up">
      <section className="simple-cta-band">
        <div className="site-shell simple-cta-inner">
          <h2>Book a consultation</h2>
          <p>Ready to discuss your symptoms and treatment options? Ask for a home visit around Glasgow, or a video appointment from anywhere in the UK.</p>
          <Link className="button secondary cta-white" href="/book">
            Reserve your time
          </Link>
        </div>
      </section>
      </Reveal>
    </div>
  );
}
