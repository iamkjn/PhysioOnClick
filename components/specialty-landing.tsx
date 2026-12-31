import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ProtectedImageFrame } from "@/components/image-protection";
import { Reveal } from "@/components/reveal";
import { NoSnippet, noSnippetPrices } from "@/components/no-snippet";
import { ContactOptions } from "@/components/contact-options";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { VISIT_REQUEST_PATH, visitRequestHrefAbout } from "@/lib/visit-request";
import { FREE_CHAT_ABOUT, FREE_CHAT_LEAD, LANGUAGES_LINE } from "@/lib/free-chat";
import { PAGE_DISCLAIMER } from "@/lib/exercise-disclaimer";
import { APPOINTMENT_HOURS, HOME_VISIT_NOTICE_SENTENCE } from "@/lib/appointment-hours";
import { HOME_VISIT_AREA_LABEL } from "@/lib/home-visit-area";
import { homeVisitPrices } from "@/lib/home-visit-pricing";
import { specialtyImagePath, type SpecialtyPage } from "@/lib/specialty-pages";
import { founder, invoiceIssuer } from "@/lib/site-data";
import { absoluteUrl } from "@/lib/utils";
import { breadcrumbs, practiceRef } from "@/lib/structured-data";
import { withShare } from "@/lib/share-meta";

export function specialtyMetadata(page: SpecialtyPage): Metadata {
  return withShare({ alternates: { canonical: page.path }, title: page.metaTitle, description: page.metaDescription }, page.path);
}

// "31 December 2026". Pinned to UTC so the day never shifts with the server's time zone.
const reviewedDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export function SpecialtyLanding({ page }: { page: SpecialtyPage }) {
  const source = page.path.slice(1).replace(/-/g, "_");
  return (
    <div className="site-shell">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Service",
        name: page.h1,
        serviceType: page.name,
        description: page.lead,
        provider: practiceRef(),
        areaServed: { "@type": "City", name: "Glasgow" },
        url: absoluteUrl(page.path)      }} />
      <JsonLd data={breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Home visits", path: "/physiotherapy-home-visits-glasgow" },
        { name: page.name, path: page.path }
      ])} />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: page.faqs.filter((faq) => !faq.answer.includes("£")).map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer }
        }))
      }} />

      <section className="page-hero page-hero-split">
        <div className="stack">
          <span className="eyebrow">{page.name}</span>
          <h1>{page.h1}</h1>
          <p className="lead">{page.lead}</p>
          <p>
            Home assessment <NoSnippet>{homeVisitPrices.initial}</NoSnippet>, follow-ups <NoSnippet>{homeVisitPrices.followUp}</NoSnippet>. Home visits
            cover {HOME_VISIT_AREA_LABEL}, and run {APPOINTMENT_HOURS.phrase}. {HOME_VISIT_NOTICE_SENTENCE}
          </p>
          <ContactOptions topic="condition" source={`${source}_page`} lead="Not sure it is right for you? Ask us first, with no obligation to book." />
          <div className="button-row">
            <TrackedBookLink className="button primary" href="/book?visit=home" source={`${source}_page`} event="book_now_click">
              Reserve your visit
            </TrackedBookLink>
          </div>
        </div>
        <div className="page-hero-aside checklist-panel">
          <h2>Signs it may help</h2>
          <ul className="clean-list">
            {page.signs.map((sign) => <li key={sign}>{sign}</li>)}
          </ul>
        </div>
      </section>

      <section className="page-section">
        <ProtectedImageFrame watermark>
          <Image
            className="specialty-cover"
            src={specialtyImagePath(page)}
            alt={page.imageAlt}
            width={1536}
            height={1024}
            unoptimized
            draggable={false}
          />
        </ProtectedImageFrame>
      </section>

      <section className="page-section two-col">
        <Reveal direction="up">
          <div className="panel stack soft-panel">
            <h2>Who it is for</h2>
            <ul className="clean-list">
              {page.helps.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </Reveal>
        <Reveal direction="up" delay={80}>
          <div className="panel stack image-panel">
            <h2>What happens</h2>
            <ul className="clean-list">
              {page.visit.map((step) => <li key={step.title}><strong>{step.title}:</strong> {step.detail}</li>)}
            </ul>
          </div>
        </Reveal>
      </section>

      {page.about ? (
        <Reveal direction="up">
          <section className="page-section stack">
            <h2>{page.about.heading}</h2>
            {page.about.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        </Reveal>
      ) : null}

      {page.atHome ? (
        <Reveal direction="up">
          <section className="page-section stack">
            <h2>{page.atHome.heading}</h2>
            <ul className="clean-list">
              {page.atHome.points.map((point) => <li key={point}>{point}</li>)}
              <li>
                <Link className="inline-link" href={visitRequestHrefAbout(FREE_CHAT_ABOUT)}>{FREE_CHAT_LEAD}</Link>
              </li>
              <li>{LANGUAGES_LINE}</li>
            </ul>
          </section>
        </Reveal>
      ) : null}

      <Reveal direction="up">
        <section className="page-section stack">
          <h2>When to get medical help first</h2>
          <p>{page.urgent}</p>
          <p>
            Read more:{" "}
            {page.related.map((link, index) => (
              <span key={link.href}>
                {index > 0 ? ", " : null}
                <Link className="inline-link" href={link.href}>{link.label}</Link>
              </span>
            ))}
          </p>
        </section>
      </Reveal>

      <Reveal direction="up">
        <section className="page-section stack service-faqs">
          <h2>Common questions</h2>
          {page.faqs.map((faq) => (
            <details key={faq.question}>
              <summary>{faq.question}</summary>
              <p>{noSnippetPrices(faq.answer)}</p>
            </details>
          ))}
        </section>
      </Reveal>

      {page.sources ? (
        <Reveal direction="up">
          <section className="page-section stack" data-sources>
            <h2>Sources</h2>
            <ol>
              {page.sources.map((source) => (
                <li key={source.url}>
                  <a className="inline-link" href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>
                </li>
              ))}
            </ol>
            {page.reviewedOn ? (
              <p className="specialty-reviewed" data-reviewed-line>
                Reviewed by {founder.name} (HCPC {invoiceIssuer.hcpcNumber}) on {reviewedDate(page.reviewedOn)}.
              </p>
            ) : null}
            <p className="exlib-selftest-disclaimer" data-page-disclaimer role="note">{PAGE_DISCLAIMER}</p>
          </section>
        </Reveal>
      ) : null}

      <Reveal direction="up">
        <section className="simple-cta-band">
          <div className="site-shell simple-cta-inner">
            <span className="eyebrow">Ready to start?</span>
            <h2>Request a physiotherapy home visit</h2>
            <p>Tell us what is going on and when suits you. A booking request needs no upfront payment.</p>
            <div className="button-row" style={{ justifyContent: "center" }}>
              <Link className="button secondary cta-white" href="/book?visit=home">Reserve your visit</Link>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
