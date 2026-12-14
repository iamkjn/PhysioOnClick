// components/google-reviews.tsx
import { Reveal } from "@/components/reveal";
import { curatedGoogleReviews } from "@/lib/google-reviews-curated";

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
    </div>
  );
}
