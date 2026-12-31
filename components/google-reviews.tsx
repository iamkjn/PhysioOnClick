// components/google-reviews.tsx
import { Reveal } from "@/components/reveal";
import { curatedGoogleReviews } from "@/lib/google-reviews-curated";
import { GOOGLE_REVIEW_URL, GOOGLE_REVIEWS_URL } from "@/lib/practice-contact";

function Stars({ value }: { value: number }) {
  return (
    <span className="tp-stars" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < value ? "tp-star is-on" : "tp-star"}>
          ★
        </span>
      ))}
    </span>
  );
}

/** The homepage shows the first `limit` reviews (newest first, with the strongest older one kept in). */
export function GoogleReviews({ limit = 4 }: { limit?: number }) {
  const shown = curatedGoogleReviews.slice(0, limit);
  if (shown.length === 0) return null;
  return (
    <div className="home-testimonial-stack">
      <Reveal direction="up">
        <p className="tp-summary-meta">
          Selected patient reviews from <strong>Google</strong>
        </p>
      </Reveal>
      {shown.map((r, i) => (
        <Reveal key={r.id} direction="up" delay={75 + i * 60}>
          <blockquote className="card home-testimonial-card">
            <Stars value={r.stars} />
            <p>{r.text}</p>
            <footer>
              <strong>{r.author}</strong>
              <span>
                Review on Google &middot;{" "}
                {new Date(r.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
              </span>
            </footer>
          </blockquote>
        </Reveal>
      ))}
      {/* Plain, incentive-free links: Google bans paying or rewarding for reviews. */}
      <Reveal direction="up" delay={75 + shown.length * 60}>
        <p className="tp-summary-meta google-review-links">
          <a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer">
            Read all reviews on Google
          </a>{" "}
          &middot;{" "}
          <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">
            Leave a Google review
          </a>
        </p>
      </Reveal>
    </div>
  );
}
