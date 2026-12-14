// lib/google-reviews-curated.ts
// Hand-picked Google reviews, shown while the Google Business Profile is
// unverified (the Places API cannot be used for it). Same rules as
// lib/trustpilot-curated.ts: genuine patients only, owner-confirmed, exact
// excerpts with "…" for omissions, experience of care rather than treatment
// outcome claims (CAP Code 12.1). Seen on the owner's Business Profile
// reviews screen on 2026-12-13 and 2026-12-14. No Review/AggregateRating structured data.

export interface CuratedGoogleReview {
  id: string;
  stars: number;
  text: string;
  author: string;
  /** Month the review was posted, approximate from Google's relative date. */
  createdAt: string;
}

export const curatedGoogleReviews: CuratedGoogleReview[] = [
  {
    id: "google-chaps-pa",
    stars: 5,
    text:
      "I've had two physiotherapy sessions with Shivaliba so far and have been really impressed with her approach. She's helped me understand my shoulder injury… Professional, knowledgeable and genuinely helpful. Highly recommended.",
    author: "CHAPS PA",
    createdAt: "2026-12-14T00:00:00Z",
  },
  {
    id: "google-rithik-sah",
    stars: 5,
    text:
      "I reached out to PhysioOnClick when knee pain started getting in the way of my daily routine. After a thorough assessment, they put together a set of exercises tailored specifically to my knee and recovery goals. Their advice was clear and professional, and I felt genuinely supported throughout my rehab.",
    author: "Rithik Sah",
    createdAt: "2026-12-13T00:00:00Z",
  },
  {
    id: "google-nishanth-kozhiparambil",
    stars: 5,
    text:
      "The physiotherapist carried out a detailed assessment and explained what could be contributing to my symptoms. I was given exercises specifically suited to my needs and clear advice on managing my pain at home. A professional and supportive physiotherapy service.",
    author: "nishanth kozhiparambil",
    createdAt: "2026-12-13T00:00:00Z",
  },
  {
    id: "google-christina-corbett",
    stars: 5,
    text:
      "Shivaliba offered an outstanding service. She was very quick to diagnose my issue… She is very customer focused, empathetic and supportive. Her kind approach was very much needed and appreciated… I would highly recommend her and look forward to the next session.",
    author: "Christina Corbett",
    createdAt: "2026-11-29T00:00:00Z",
  },
  {
    id: "google-wayne-thomas",
    stars: 5,
    text:
      "She is very professional and makes you feel at ease… Nothing but recommendations for PhysioOnClick.",
    author: "Wayne Thomas",
    createdAt: "2026-12-11T00:00:00Z",
  },
];
