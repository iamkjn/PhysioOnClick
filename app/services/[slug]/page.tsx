import { NoSnippet, noSnippetPrices } from "@/components/no-snippet";
import type { Metadata } from "next";
import Image from "next/image";
import { ProtectedImageFrame } from "@/components/image-protection";
import { LibraryCopyrightNotice } from "@/components/exercise-library/library-copyright-notice";
import Link from "next/link";
import { notFound } from "next/navigation";

import { articlesForServiceSlug } from "@/lib/blog";
import { getCondition } from "@/lib/exercise-library";
import { getOnlinePhysioPage } from "@/lib/online-physio-pages";
import { medicalImagePlaceholder } from "@/lib/image-placeholders";
import { founder, initialAssessmentPrice, services } from "@/lib/site-data";
import { APPOINTMENT_HOURS_SENTENCE, HOME_VISIT_NOTICE_SENTENCE } from "@/lib/appointment-hours";
import { HOME_VISIT_AREA_LABEL, HOME_VISIT_TOWNS } from "@/lib/home-visit";
import { homeVisitPrices } from "@/lib/home-visit-pricing";
import { breadcrumbs, serviceSchema } from "@/lib/structured-data";
import { formatCurrency } from "@/lib/utils";
import { topicForPath } from "@/lib/practice-contact";
import { ConditionHelp } from "@/components/condition-help";
import { ContactOptions } from "@/components/contact-options";
import { Reveal } from "@/components/reveal";
import { ServiceReviews } from "@/components/service-reviews";
import { curatedReviewsForService } from "@/lib/trustpilot-curated";
import { TrackGrowthView } from "@/components/track-view";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { VISIT_REQUEST_PATH } from "@/lib/visit-request";
import { TrackedContentLink } from "@/components/tracked-content-link";
import { shareDefaults } from "@/lib/share-meta";

// Same reasoning as /blog/[slug]: build the six service pages once so the
// route never re-runs the (static) content lookup per-request.
export const dynamic = "force-static";

export function generateStaticParams() {
  return services.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = services.find((item) => item.slug === slug);

  if (!service) {
    return {};
  }

  const description = `${service.seoDescription} No GP referral needed.`;

  return {
    title: service.seoTitle,
    description,
    alternates: { canonical: `/services/${slug}` },
    openGraph: {
      ...shareDefaults,
      type: "website",
      title: service.seoTitle,
      description,
      url: `/services/${slug}`
    }
  };
}

export default async function ServiceDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = services.find((item) => item.slug === slug);

  if (!service) {
    notFound();
  }

  const relatedArticles = articlesForServiceSlug(service.slug, 4);
  const half = Math.ceil(service.conditions.length / 2);

  return (
    <div className="site-shell">
      <TrackGrowthView event="service_view" params={{ service_slug: service.slug }} />
      {/* MedicalTherapy links back to the practice entity by @id (declared once
          sitewide in app/layout.tsx), so the six service pages read as one
          business offering six services rather than six unrelated entities.
          Deliberately no FAQPage: Google retired FAQ rich results for every
          site in May 2026, so the visible FAQ content below stands on its own. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema(service)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Services", path: "/services" },
              { name: service.title, path: `/services/${service.slug}` }
            ])
          )
        }}
      />
      <nav aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="muted" aria-hidden="true">
          {" "}
          /{" "}
        </span>
        <Link href="/services">Services</Link>
        <span className="muted" aria-hidden="true">
          {" "}
          /{" "}
        </span>
        <span className="muted" aria-current="page">
          {service.title}
        </span>
      </nav>

      <section className="simple-page-hero">
        <span>Physiotherapy Service</span>
        <h1>{service.headline ?? service.title}</h1>
        <p>{service.summary}</p>
      </section>

      {service.answerBlock ? (
        <section className="page-section stack">
          <h2>{service.answerBlock.question}</h2>
          <p>{service.answerBlock.answer}</p>
        </section>
      ) : null}

      {/* Visitors read one service page and leave (Nov 2026: every session
          ended there). Give them a way to ask about their own problem. */}
      <section className="page-section">
        <ConditionHelp about={service.title} source="service_detail_condition" />
      </section>

      <section className="page-section stack simple-services-list">
        <Reveal direction="up">
          <article className="service-split-card">
            <div className="service-split-left">
              <ProtectedImageFrame watermark>
                <Image
                  className="service-split-image"
                  src={service.image}
                  alt={service.imageAlt ?? ""}
                  width={900}
                  height={520}
                  unoptimized
                  draggable={false}
                  priority
                  placeholder="blur"
                  blurDataURL={medicalImagePlaceholder}
                />
              </ProtectedImageFrame>
              <h3 className="service-subhead">Treatment Approach</h3>
              <ul className="service-approach-list">
                {service.approach.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
              <h3 className="service-subhead">Your First Session</h3>
              <p>{service.firstSession}</p>
            </div>
            <div className="service-split-right">
              <h3 className="service-subhead">Conditions Treated</h3>
              <div className="service-conditions-grid">
                <div>
                  {service.conditions.slice(0, half).map((condition) => (
                    <p key={condition}>{condition}</p>
                  ))}
                </div>
                <div>
                  {service.conditions.slice(half).map((condition) => (
                    <p key={condition}>{condition}</p>
                  ))}
                </div>
              </div>
              <h3 className="service-subhead">What Progress Looks Like</h3>
              <p>{service.typicalOutcomes}</p>
              <h3 className="service-subhead">When In-Person Care Is a Better Fit</h3>
              <p>{service.whenInPersonInstead}</p>
              {service.faqs?.length ? (
                <>
                  <h3 className="service-subhead">Common Questions</h3>
                  <div className="service-faqs">
                    {service.faqs.map((f) => (
                      <details key={f.question}>
                        <summary>{f.question}</summary>
                        <p>{noSnippetPrices(f.answer)}</p>
                      </details>
                    ))}
                  </div>
                </>
              ) : null}
              <div className="service-split-cta">
                <TrackedBookLink
                  className="button primary"
                  href="/book?service=initial-assessment"
                  serviceSlug={service.slug}
                  source="service_detail_page"
                >
                  Reserve your visit
                  <span className="sr-only"> for {service.title}</span>
                </TrackedBookLink>
                <p className="muted">Video assessment <NoSnippet>{formatCurrency(initialAssessmentPrice)}</NoSnippet></p>
              </div>
              <ContactOptions
                topic={topicForPath(`/services/${service.slug}`)}
                source="service_detail_page"
                lead="Not sure this is right for you? Ask us first."
              />
            </div>
          </article>
        </Reveal>
      </section>

      {service.glasgowHomeVisits ? (
        <section className="page-section stack simple-services-list" aria-labelledby="glasgow-home-visits">
          <Reveal direction="up">
            <div className="section-heading">
              <h2 id="glasgow-home-visits">{service.glasgowHomeVisits.heading}</h2>
              <p>{service.glasgowHomeVisits.intro}</p>
            </div>
          </Reveal>
          <ul className="service-approach-list">
            <li>
              <strong>Where:</strong> {HOME_VISIT_AREA_LABEL}. Towns we visit include{" "}
              {HOME_VISIT_TOWNS.slice(1, -1).join(", ")} and {HOME_VISIT_TOWNS.at(-1)}.
            </li>
            <li>
              <strong>When:</strong> {APPOINTMENT_HOURS_SENTENCE} {HOME_VISIT_NOTICE_SENTENCE}
            </li>
            <li>
              <strong>Price:</strong> <NoSnippet>{homeVisitPrices.initial}</NoSnippet> for the home assessment and{" "}
              <NoSnippet>{homeVisitPrices.followUp}</NoSnippet> for a follow-up. A home visit can include hands-on treatment
              (manual therapy) where appropriate.
            </li>
            <li>
              <strong>Who visits:</strong>{" "}
              <Link className="inline-link" href="/about">{founder.name}</Link>, {founder.credentials[0]}.
            </li>
          </ul>
          <div className="service-local-actions">
            <TrackedBookLink
              className="button primary"
              href="/book?visit=home"
              serviceSlug={service.slug}
              source="service_detail_glasgow_home_visits"
            >
              Reserve your visit
            </TrackedBookLink>
            <Link className="inline-link" href="/physiotherapy-home-visits-glasgow">
              How home visits in Glasgow work
            </Link>
          </div>
        </section>
      ) : null}

      {service.conditionPages?.length ? (
        <section className="page-section stack" aria-labelledby="condition-pages">
          <h2 id="condition-pages">Home visits in Glasgow, by condition</h2>
          <ul className="clean-list">
            {service.conditionPages.map((link) => (
              <li key={link.href}>
                <Link className="inline-link" href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ServiceReviews reviews={curatedReviewsForService(service.slug)} />

      {service.relatedConditionSlugs?.length ? (
        <section className="page-section stack simple-services-list">
          <Reveal direction="up">
            <div className="section-heading">
              <h2>Exercises for these conditions</h2>
              <p>Staged home-exercise programmes from the PhysioOnClick library for conditions treated in this service.</p>
            </div>
          </Reveal>
          <ul className="service-approach-list">
            {service.relatedConditionSlugs.map((conditionSlug) => (
              <li key={conditionSlug}>
                <TrackedContentLink
                  href={`/exercises/for/${conditionSlug}`}
                  prefetch
                  event="condition_click"
                  params={{
                    source: "service_detail_related_condition",
                    service_slug: service.slug,
                    service_title: service.title,
                    condition_slug: conditionSlug,
                    condition_name: getCondition(conditionSlug)?.name,
                  }}
                >
                  {getCondition(conditionSlug)?.name} exercises
                </TrackedContentLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {service.onlinePhysioSlugs?.length ? (
        <section className="page-section stack simple-services-list">
          <Reveal direction="up">
            <div className="section-heading">
              <h2>Online physiotherapy pages</h2>
              <p>More detail on how video sessions work for specific conditions and recovery after surgery.</p>
            </div>
          </Reveal>
          <ul className="service-approach-list">
            {service.onlinePhysioSlugs.map((physioSlug) => {
              const page = getOnlinePhysioPage(physioSlug);
              return page ? (
                <li key={physioSlug}>
                  <Link href={`/online-physiotherapy-for/${physioSlug}`} prefetch>
                    {page.name}
                  </Link>
                </li>
              ) : null;
            })}
          </ul>
        </section>
      ) : null}

      {relatedArticles.length ? (
        <section className="page-section stack simple-services-list">
          <Reveal direction="up">
            <div className="section-heading">
              <h2>Related reading</h2>
              <p>Evidence-based guides from {founder.name.split(" ")[0]} on conditions treated in this service.</p>
            </div>
          </Reveal>
          <ul className="service-approach-list">
            {relatedArticles.map((article) => (
              <li key={article.slug}>
                <Link href={`/blog/${article.slug}`} prefetch>
                  {article.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="simple-cta-band">
        <div className="site-shell simple-cta-inner">
          <span className="eyebrow">Not sure which service fits?</span>
          <h2>Start with an assessment</h2>
          <p>Book an initial assessment and we&apos;ll map out the right plan, at home around Glasgow or by video anywhere in the UK.</p>
          <TrackedBookLink
            className="button secondary cta-white"
            href="/book?service=initial-assessment"
            serviceSlug="cta_band"
            source="service_detail_cta_band"
            extraEvent="book_now_click"
            extraSource="service_detail"
          >
            Reserve your visit
          </TrackedBookLink>
        </div>
      </section>

      <LibraryCopyrightNotice content="This page and its images are" inset />
    </div>
  );
}
