import { NoSnippet, noSnippetPrices } from "@/components/no-snippet";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { GoogleReviews } from "@/components/google-reviews";
import { ContactOptions } from "@/components/contact-options";
import { Reveal } from "@/components/reveal";
import { ServiceReviews } from "@/components/service-reviews";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { APPOINTMENT_HOURS } from "@/lib/appointment-hours";
import { homeVisitPriceRange, PAYMENT_CHOICE_SHORT, PAYMENT_REASSURANCE } from "@/lib/home-visit-pricing";
import { POSTOP_READINESS, TOWN_PROBLEMS, townFaqs, townSeoDescription, townSeoTitle, VISIT_PREPARE, VISIT_STEPS } from "@/lib/home-visit-town-copy";
import { getHomeVisitTown, homeVisitTownImage, homeVisitTownPath, homeVisitTowns, TOWN_IMAGE_ALT } from "@/lib/home-visit-towns";
import { locationAreaPath, locationAreas } from "@/lib/locations";
import { founder } from "@/lib/site-data";
import { breadcrumbs, practiceRef } from "@/lib/structured-data";
import { curatedReviewsForServicesOverview } from "@/lib/trustpilot-curated";
import { VISIT_REQUEST_PATH } from "@/lib/visit-request";
import { shareDefaults } from "@/lib/share-meta";

// One page per town we visit (data and the rules for adding a town live in
// lib/home-visit-towns.ts). Prices, hours and the signed-off clearance
// sentences are derived here, never written per town.
//
// Statically generated per town. Deliberately no `dynamicParams = false` -
// on OpenNext that 404s every path on deploy (known repo hazard).
export const dynamic = "force-static";

const NHSGGC_SELF_REFERRAL_URL =
  "https://www.nhsggc.scot/hospitals-services/services-a-to-z/musculoskeletal-msk-physiotherapy/self-referral-to-adult-msk-physiotherapy/";

export function generateStaticParams() {
  return homeVisitTowns.map((t) => ({ town: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ town: string }>;
}): Promise<Metadata> {
  const { town: slug } = await params;
  const town = getHomeVisitTown(slug);
  if (!town) return {};
  const title = townSeoTitle(town);
  const description = townSeoDescription(town);
  return {
    title,
    description,
    alternates: { canonical: homeVisitTownPath(town.slug) },
    openGraph: { ...shareDefaults, type: "website", title, description, url: homeVisitTownPath(town.slug) },
  };
}

export default async function HomeVisitTownPage({
  params,
}: {
  params: Promise<{ town: string }>;
}) {
  const { town: slug } = await params;
  const town = getHomeVisitTown(slug);
  if (!town) notFound();

  const faqs = townFaqs(town);
  const otherTowns = homeVisitTowns.filter((t) => t.slug !== town.slug);
  const source = `home_visits_town_${town.slug.replace(/-/g, "_")}`;
  // The regional hub this town belongs to (Lanarkshire, Ayrshire...). Naming and
  // linking it tells search engines which part of the map each town page is
  // about, so neighbouring-region pages stop competing for each other's town.
  const area = locationAreas.find((a) => a.places.some((p) => p.townSlug === town.slug));

  return (
    <div className="site-shell town-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: `Physiotherapy home visits in ${town.name}`,
            about: practiceRef(),
            mainEntity: {
              "@type": "Service",
              name: `Physiotherapy home visits in ${town.name}`,
              serviceType: "Home visit physiotherapy",
              provider: practiceRef(),
              areaServed: { "@type": "City", name: town.name },
            },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Home visits", path: "/physiotherapy-home-visits-glasgow" },
              { name: town.name, path: homeVisitTownPath(town.slug) },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.filter((faq) => !faq.answer.includes("£")).map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: { "@type": "Answer", text: faq.answer },
            })),
          }),
        }}
      />

      <section className="page-hero page-hero-split">
        <div className="stack">
          <span className="eyebrow">Home visits &middot; {town.council}</span>
          <h1>Physiotherapy home visits in {town.name}</h1>
          <p className="lead">
            A Glasgow-based, HCPC registered physiotherapist comes to your home in {town.name}. The initial home
            assessment is <NoSnippet>{homeVisitPriceRange(town.districts).initial}</NoSnippet> and follow-ups are{" "}
            <NoSnippet>{homeVisitPriceRange(town.districts).followUp}</NoSnippet>. {PAYMENT_CHOICE_SHORT} Cash accepted.
          </p>
          <p>
            Visits run {APPOINTMENT_HOURS.phrase}, evenings and weekends included, so you don&rsquo;t need
            to take time off work.
          </p>
          <ContactOptions
            topic="home-visit"
            source={source}
            lead={`Not sure a home visit in ${town.name} is right for you? Ask us first, with no obligation to book.`}
          />
          <div className="button-row">
            <TrackedBookLink className="button primary" href="/book?visit=home" source={source} event="book_now_click">
              Reserve your visit
            </TrackedBookLink>
          </div>
            <p className="pay-your-way">{PAYMENT_REASSURANCE}</p>
        </div>
        <div className="page-hero-aside checklist-panel stack">
          <img
            className="town-art"
            src={homeVisitTownImage(town.slug)}
            alt={TOWN_IMAGE_ALT[town.slug] ?? ""}
            width={800}
            height={450}
            fetchPriority="high"
          />
          <h2>Where we visit</h2>
          <p>
            <strong>{town.name}:</strong> {town.districts.join(", ")}
          </p>
          <p>Nearby: {town.nearby.join(", ")}.</p>
          <p className="muted">Enter your postcode when you book to confirm we cover your street.</p>
        </div>
      </section>

      <Reveal direction="up">
        <section className="page-section stack">
          <h2>Home physio in {town.name}</h2>
          <p>{town.intro}</p>
          <p>{town.localNote}</p>
          <p>
            Looking for a mobile physiotherapist near you in {town.name}? {founder.name}, a{" "}
            <Link className="inline-link" href="/glasgow-physiotherapist">
              physiotherapist in Glasgow
            </Link>
            , comes to your home in {town.name}
            {area ? (
              <>
                , part of our{" "}
                <Link className="inline-link" href={locationAreaPath(area.slug)}>
                  {area.shortName ?? area.name} home visit area
                </Link>
              </>
            ) : null}
            , so you don&rsquo;t have to travel. Our{" "}
            <Link className="inline-link" href="/physiotherapy-home-visits-glasgow">
              physiotherapy home visits
            </Link>{" "}
            also cover Glasgow and the towns around it.
          </p>
          {town.nhsggcSelfReferralNote ? (
            <p>
              {town.name} is in NHS Greater Glasgow and Clyde, and{" "}
              <a className="inline-link" href={NHSGGC_SELF_REFERRAL_URL}>the board&rsquo;s physio self-referral</a> can&rsquo;t be used if you
              need a home visit. You can book one with us directly, without going through your GP.
            </p>
          ) : null}
        </section>
      </Reveal>

      <Reveal direction="up">
        <section className="page-section stack" aria-labelledby="town-steps-heading">
          <h2 id="town-steps-heading">What happens when we visit you in {town.name}</h2>
          <p>From your first message to your follow-up, this is how it works.</p>
          <div className="town-steps-layout">
            <ol className="home-next-steps town-steps">
              {VISIT_STEPS.map((step) => (
                <li key={step.title}>
                  <strong>{step.title}</strong>
                  <span>{step.text}</span>
                </li>
              ))}
            </ol>
            <aside className="panel stack soft-panel town-ready">
              <h3>What to have ready</h3>
              <ul className="clean-list">
                {VISIT_PREPARE.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="button-row">
                <TrackedBookLink className="button primary" href="/book?visit=home" source={`${source}_steps`} event="book_now_click">
                  Reserve your visit
                </TrackedBookLink>
              </div>
            </aside>
          </div>
        </section>
      </Reveal>

      <section className="page-section stack">
        <GoogleReviews limit={3} />
      </section>

      <Reveal direction="up">
        <section className="page-section stack" aria-labelledby="town-problems-heading">
          <h2 id="town-problems-heading">What we see in {town.name}</h2>
          <p>An assessment at home and a plan you can follow, for problems such as:</p>
          <ul className="clean-list">
            {TOWN_PROBLEMS.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
          <p>
            Not sure it&rsquo;s for you? <Link className="inline-link" href={VISIT_REQUEST_PATH}>Ask for a call back</Link>. It
            costs nothing to ask.
          </p>
        </section>
      </Reveal>

      {town.hospital ? (
        <Reveal direction="up">
          <section className="page-section stack">
            <h2>Coming home from hospital</h2>
            <p>{town.hospital.note}</p>
            <p>
              Bring your discharge letter and any precautions you were given to the first visit. We&rsquo;re a private
              service, independent of {town.hospital.board}, so we don&rsquo;t receive your hospital records.
            </p>
            <p>{POSTOP_READINESS}</p>
          </section>
        </Reveal>
      ) : null}

      <section className="page-section two-col">
        <Reveal direction="up">
          <div className="panel stack soft-panel">
            <h2>What a visit includes</h2>
            <ul className="clean-list">
              <li>An assessment at home: your history, your goals and how you move</li>
              <li>
                Hands-on treatment where appropriate, alongside exercise and advice (
                <Link className="inline-link" href="/manual-therapy-glasgow">manual therapy</Link>)
              </li>
              <li>An exercise plan set up for the space you actually have, with a written summary afterwards</li>
              <li>A family member or carer welcome to join and learn how to help</li>
            </ul>
            <p>
              <Link className="inline-link" href="/physiotherapy-home-visits-glasgow">More about home visits and how to prepare</Link>
            </p>
          </div>
        </Reveal>
        <Reveal direction="up" delay={80}>
          <div className="panel stack image-panel">
            <h2>Who you&rsquo;ll see</h2>
            <p>
              {founder.name}, {founder.credentials.join(", ")}. Visits run 7 days a week, 9am to 9pm, around
              work and family.
            </p>
            <p>
              <Link className="inline-link" href="/about">About {founder.name.split(" ")[0]}</Link> &middot;{" "}
              <Link className="inline-link" href="/pricing">All prices</Link>
            </p>
          </div>
        </Reveal>
      </section>

      <ServiceReviews reviews={curatedReviewsForServicesOverview()} />

      <Reveal direction="up">
        <section className="page-section stack service-faqs">
          <h2>{town.name} home visit questions</h2>
          {faqs.map((faq) => (
            <details key={faq.question}>
              <summary>{faq.question}</summary>
              <p>{noSnippetPrices(faq.answer)}</p>
            </details>
          ))}
        </section>
      </Reveal>

      <Reveal direction="up">
        <section className="page-section stack">
          <h2>Other places we visit</h2>
          <details className="other-towns">
            <summary>See all {otherTowns.length} other areas</summary>
            <ul className="other-towns-list">
              {otherTowns.map((t) => (
                <li key={t.slug}>
                  <Link className="inline-link" href={homeVisitTownPath(t.slug)}>
                    {t.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <p>
            <Link className="inline-link" href="/physiotherapy-home-visits-glasgow">Glasgow and everywhere else we cover</Link>
          </p>
          <p>
            Outside the area? <Link className="inline-link" href="/online-physiotherapy-scotland">Video appointments</Link> work anywhere in the
            UK.
          </p>
        </section>
      </Reveal>

      <Reveal direction="up">
        <section className="simple-cta-band" id="book">
          <div className="site-shell simple-cta-inner">
            <span className="eyebrow">Ready to book?</span>
            <h2>Ask for a home visit in {town.name}</h2>
            <p>Leave your name and number and we&rsquo;ll call you to arrange a time.</p>
            <div className="button-row" style={{ justifyContent: "center" }}>
              <Link className="button secondary cta-white" href="/book?visit=home">
                Reserve your visit
              </Link>
            </div>
            <p className="pay-your-way">{PAYMENT_REASSURANCE}</p>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
