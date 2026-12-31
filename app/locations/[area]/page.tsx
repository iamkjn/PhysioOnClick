import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, CalendarClock, House, MapPin, UserRoundCheck } from "lucide-react";

import { HomePostcodeCheck } from "@/components/home-postcode-check";
import { LocationCards } from "@/components/location-cards";
import { NoSnippet, noSnippetPrices } from "@/components/no-snippet";
import { Reveal } from "@/components/reveal";
import { ServiceReviews } from "@/components/service-reviews";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { APPOINTMENT_HOURS, APPOINTMENT_HOURS_SENTENCE, HOME_VISIT_NOTICE_SENTENCE } from "@/lib/appointment-hours";
import { HOME_VISIT_PRICE_NOTE, homeVisitPriceRange, PAYMENT_METHODS_NOTE, PAYMENT_REASSURANCE } from "@/lib/home-visit-pricing";
import { NEURO_CLEARANCE, POSTOP_READINESS } from "@/lib/home-visit-town-copy";
import { getHomeVisitTown, homeVisitTownImage, homeVisitTownPath } from "@/lib/home-visit-towns";
import { areaDistricts, getLocationArea, locationAreaImage, locationAreaPath, locationAreas } from "@/lib/locations";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import { breadcrumbs, practiceRef } from "@/lib/structured-data";
import { curatedReviewsForServicesOverview } from "@/lib/trustpilot-curated";
import { VISIT_REQUEST_PATH } from "@/lib/visit-request";
import { shareDefaults } from "@/lib/share-meta";
import { GlasgowGuideLinks } from "@/components/glasgow-guide-links";

// Statically generated per area. Deliberately no `dynamicParams = false` -
// on OpenNext that 404s every path on deploy (known repo hazard).
export const dynamic = "force-static";

const care = [
  {
    title: "Falls and balance",
    text: "Strength and balance work in the rooms where you actually move about.",
    href: "/falls-prevention-physiotherapy-glasgow",
    image: "/images/locations/care-falls.jpg",
    alt: "Illustration of a physiotherapist steadying a man practising balance in his kitchen",
  },
  {
    title: "Older adults",
    text: "Getting up from a chair, stairs and walking with more confidence.",
    href: "/elderly-physiotherapy-glasgow",
    image: "/images/locations/care-older.jpg",
    alt: "Illustration of a physiotherapist helping an older woman stand up from an armchair",
  },
  {
    title: "Sports injuries",
    text: "Assessment and a step-by-step plan back to the activity you enjoy.",
    href: "/sports-injury-physiotherapy-glasgow",
    image: "/images/locations/care-sports.jpg",
    alt: "Illustration of a physiotherapist guiding an ankle exercise with a resistance band",
  },
  {
    title: "Long-term pain",
    text: "Back, neck and joint pain, with exercise, advice and hands-on care where suitable.",
    href: "/chronic-pain-physiotherapy-glasgow",
    image: "/images/locations/care-pain.jpg",
    alt: "Illustration of a physiotherapist helping a seated man stretch his upper back",
  },
];

export function generateStaticParams() {
  return locationAreas.map((a) => ({ area: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }): Promise<Metadata> {
  const { area: slug } = await params;
  const area = getLocationArea(slug);
  if (!area) return {};
  const name = area.shortName ?? area.name;
  // Search results cut a title at about 60 characters, so step down to a
  // shorter form until it fits (the last form is the shortest and always used).
  const titleForms = [
    `Home Physio in ${name}: Towns and Postcodes | PhysioOnClick`,
    `Home Physio in ${name}: Postcodes | PhysioOnClick`,
    `Home Physio in ${name} | PhysioOnClick`,
  ];
  const title = titleForms.find((form) => form.length <= 60) ?? titleForms[titleForms.length - 1];
  const description = `Physiotherapy home visits in ${name} from a Glasgow-based HCPC registered physio, 7 days 9am–9pm. See the towns and postcodes we visit.`;
  return {
    title,
    description,
    alternates: { canonical: locationAreaPath(area.slug) },
    openGraph: { ...shareDefaults, type: "website", title, description, url: locationAreaPath(area.slug) },
  };
}

export default async function LocationAreaPage({ params }: { params: Promise<{ area: string }> }) {
  const { area: slug } = await params;
  const area = getLocationArea(slug);
  if (!area) notFound();

  const price = homeVisitPriceRange(areaDistricts(area));
  const source = `locations_${area.slug.replace(/-/g, "_")}`;
  const townCards = [...new Set(area.places.flatMap((p) => (p.townSlug ? [p.townSlug] : [])))]
    .map((slug) => getHomeVisitTown(slug))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const faqs = [
    {
      question: `How do I know if you visit my home in ${area.name}?`,
      answer:
        "Enter your postcode in the checker on this page. If you can't see your street or village, send us a request and we'll talk through the options. A request costs nothing.",
    },
    {
      question: `How much is a home visit in ${area.name}?`,
      answer: `The initial home assessment is ${price.initial} and follow-ups are ${price.followUp}. ${HOME_VISIT_PRICE_NOTE} ${PAYMENT_METHODS_NOTE}`,
    },
    {
      question: "When can you visit?",
      answer: `${APPOINTMENT_HOURS_SENTENCE} ${HOME_VISIT_NOTICE_SENTENCE}`,
    },
    {
      question: "Do I need a GP referral?",
      answer: `No, you can book directly. ${NEURO_CLEARANCE} ${POSTOP_READINESS}`,
    },
    {
      question: "Do you have a clinic in the area?",
      answer:
        "No. We have no clinic or premises, so in-person care happens in your home. Video appointments are also available.",
    },
  ];

  return (
    <div className="site-shell">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            name: `Physiotherapy home visits in ${area.name}`,
            serviceType: "Home visit physiotherapy",
            provider: practiceRef(),
            areaServed: area.places.map((p) => ({ "@type": "Place", name: p.name })),
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Areas we cover", path: "/locations" },
              { name: area.name, path: locationAreaPath(area.slug) },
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
            mainEntity: faqs
              .filter((faq) => !faq.answer.includes("£"))
              .map((faq) => ({
                "@type": "Question",
                name: faq.question,
                acceptedAnswer: { "@type": "Answer", text: faq.answer },
              })),
          }),
        }}
      />

      <section className="location-banner">
        <img src={locationAreaImage(area.slug)} alt={area.imageAlt} width={800} height={450} fetchPriority="high" />
        <div className="location-banner-text">
          <p className="location-crumbs">
            <Link href="/">Home</Link> / <Link href="/locations">Areas we cover</Link> / {area.name}
          </p>
          <span className="location-pin">
            <MapPin aria-hidden="true" size={22} />
          </span>
          <h1>Physiotherapy home visits in {area.name}</h1>
          <p>{area.intro}</p>
          <div className="button-row">
            <TrackedBookLink className="button secondary cta-white" href="/book?visit=home" source={source} event="book_now_click">
              Reserve your visit
            </TrackedBookLink>
          </div>
            <p className="pay-your-way">{PAYMENT_REASSURANCE}</p>
          {PRACTICE_PHONE && PRACTICE_PHONE_HREF ? (
            <p>
              Or call or text <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>
            </p>
          ) : null}
        </div>
      </section>

      <ul className="location-features">
        <li>
          <House aria-hidden="true" size={24} />
          <strong>Home visits</strong>
          <span>No travel or parking</span>
        </li>
        <li>
          <CalendarClock aria-hidden="true" size={24} />
          <strong>7 days, 9am to 9pm</strong>
          <span>Evenings and weekends</span>
        </li>
        <li>
          <BadgeCheck aria-hidden="true" size={24} />
          <strong>HCPC registered</strong>
          <span>CSP member</span>
        </li>
        <li>
          <UserRoundCheck aria-hidden="true" size={24} />
          <strong>No GP referral</strong>
          <span>Book with us directly</span>
        </li>
      </ul>

      <section className="page-section location-about">
        <div className="stack">
          <h2>Home physiotherapy in {area.name}</h2>
          {area.about.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <h3>Coming home from hospital</h3>
          <p>
            If you have recently come home from {area.hospitals.names}, we can continue your rehab at home. We are a
            private service, independent of {area.hospitals.board}, so we don&rsquo;t receive your hospital records.
            Keep your discharge letter and any exercise sheets for the first visit.
          </p>
          <p>{POSTOP_READINESS}</p>
          {area.nhsggc ? (
            <p>
              In NHS Greater Glasgow and Clyde, the board&rsquo;s physiotherapy self-referral can&rsquo;t be used if you
              need a home visit. You can book one with us directly.
            </p>
          ) : null}
        </div>
        <aside className="panel stack checklist-panel">
          <h2>Your visit</h2>
          <p>
            <strong>Initial assessment:</strong> <NoSnippet>{price.initial}</NoSnippet>
            <br />
            <strong>Follow-up:</strong> <NoSnippet>{price.followUp}</NoSnippet>
          </p>
          <p>Visits run {APPOINTMENT_HOURS.phrase}.</p>
          <ul className="clean-list">
            <li>An assessment of your history, goals and how you move</li>
            <li>Hands-on treatment where appropriate</li>
            <li>An exercise plan set up for your space</li>
            <li>A written summary afterwards</li>
          </ul>
        </aside>
      </section>

      <Reveal direction="up">
        <section className="page-section stack">
          <h2>What we can help with at home</h2>
          <ul className="location-grid">
            {care.map((item) => (
              <li key={item.href}>
                <Link className="location-card" href={item.href}>
                  <img src={item.image} alt={item.alt} width={640} height={400} loading="lazy" />
                  <span className="location-card-body">
                    <span>
                      <strong>{item.title}</strong>
                      <span>{item.text}</span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p>
            Also <Link className="inline-link" href="/services/post-surgical-rehabilitation">rehab after surgery</Link>,{" "}
            <Link className="inline-link" href="/services/neurological-rehabilitation">neurological rehabilitation</Link> and{" "}
            <Link className="inline-link" href="/manual-therapy-glasgow">manual therapy</Link>.
          </p>
        </section>
      </Reveal>

      <Reveal direction="up">
        <section className="page-section stack">
          <h2>Towns and neighbourhoods we visit</h2>
          <ul className="location-places">
            {area.places.map((p) => (
              <li key={p.name}>
                <MapPin aria-hidden="true" size={16} />
                {p.townSlug ? (
                  <Link className="inline-link" href={homeVisitTownPath(p.townSlug)}>{p.name}</Link>
                ) : (
                  <strong>{p.name}</strong>
                )}
                <span>{p.districts.join(", ")}</span>
              </li>
            ))}
          </ul>
          {townCards.length > 0 && (
            <ul className="location-grid">
              {townCards.map((t) => (
                <li key={t.slug}>
                  <Link className="location-card" href={homeVisitTownPath(t.slug)}>
                    <img src={homeVisitTownImage(t.slug)} alt="" width={800} height={450} loading="lazy" />
                    <span className="location-card-body">
                      <span>
                        <strong>{t.name}</strong>
                        <span>{t.districts.join(", ")}</span>
                      </span>
                      <ArrowRight aria-hidden="true" size={18} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Reveal>

      <HomePostcodeCheck />

      <ServiceReviews reviews={curatedReviewsForServicesOverview()} />

      {area.slug === "glasgow" ? <GlasgowGuideLinks current="areas" /> : null}

      <Reveal direction="up">
        <section className="page-section stack service-faqs">
          <h2>{area.shortName ?? area.name} home visit questions</h2>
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
          <h2>Other areas we cover</h2>
          <LocationCards areas={locationAreas.filter((a) => a.slug !== area.slug)} />
        </section>
      </Reveal>
    </div>
  );
}
