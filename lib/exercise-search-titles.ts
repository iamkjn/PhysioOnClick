// Search-result titles for the exercise pages that carry real impressions.
// Each name is the phrasing people actually type, taken from Search Console
// queries for that page (90 days to 2026-10-07): e.g. "spanish squat hold",
// "ankle pumps after surgery", "banded terminal knee extension". The catalogue
// title (H1, cards) is untouched; only <title> and the schema name use these.
// Re-pull GSC queries before adding to or changing this list.
import { exercises } from "@/lib/exercises";

export const EXERCISE_SEARCH_TITLES: Record<string, string> = {
  "spanish-squat": "Spanish Squat Hold (Isometric)",
  "quad-sets": "Quad Sets Exercise",
  "wall-squat-hold": "Wall Squat Hold",
  "wall-slide": "Wall Slides Exercise",
  "isometric-neck-hold": "Isometric Neck Holds",
  "elbow-flexion-extension": "Elbow Flexion and Extension Exercise",
  "ankle-pumps-post-surgery": "Ankle Pumps After Surgery",
  "hip-hitch": "Hip Hitch / Pelvic Drop Exercise",
  "chin-tuck": "Chin Tuck Exercise",
  "mckenzie-press-up": "McKenzie Press-Up (Push-Up)",
  "box-step-down": "Box Step-Down Exercise",
  "resisted-wrist-flexion": "Resisted Wrist Flexion Exercise",
  "tyler-twist-flexbar": "Tyler Twist (Tennis Elbow Twist Bar)",
  "single-leg-balance": "Single Leg Balance Exercise",
  "median-nerve-glide": "Median Nerve Glides",
  "nordic-hamstring-curl-assisted": "Assisted Nordic Hamstring Curl",
  "prone-neck-extension": "Prone Neck Extension (Neck Lifts)",
  "seated-calf-raise": "Seated Calf Raise (Soleus Raise)",
  "terminal-knee-extension-band": "Banded Terminal Knee Extension",
  "scapular-retraction-band-row": "Banded Scapular Retraction",
};

// 2026-11-24 expansion: not yet in Search Console, so these use the common
// name for each movement. Keyed in only once the record is in `exercises`
// (drafts are dev-only), so nothing here reaches prod before sign-off.
const NEW_EXERCISE_SEARCH_TITLES: Record<string, string> = {
  "assisted-shoulder-external-rotation-stick": "Shoulder External Rotation with Stick",
  "wrist-radial-ulnar-deviation": "Wrist Radial and Ulnar Deviation",
  "thumb-extension-table": "Thumb Extension Exercise",
  "isolated-finger-dip-flexion-extension": "DIP Joint Blocking Exercise",
  "piriformis-crossed-leg-stretch": "Seated Piriformis Stretch",
  "standing-adductor-stretch": "Standing Adductor (Groin) Stretch",
  "supine-knee-rolls": "Knee Rolls (Lower Trunk Rotation)",
  "standing-trunk-side-flexion": "Standing Side Bend Exercise",
  "heel-prop-knee-extension": "Heel Props for Knee Extension",
  "jaw-lateral-movement": "Side-to-Side Jaw Exercise",
};
for (const { slug } of exercises) {
  if (slug in NEW_EXERCISE_SEARCH_TITLES) EXERCISE_SEARCH_TITLES[slug] = NEW_EXERCISE_SEARCH_TITLES[slug];
}

/** The name to lead the search title with: the searched phrasing when we
 *  have it, else the catalogue title (+ "Exercise" for short bare names). */
export function exerciseSearchName(slug: string, title: string): string {
  const searched = EXERCISE_SEARCH_TITLES[slug];
  if (searched) return searched;
  return title.length <= 18 && !/exercise$/i.test(title) ? `${title} Exercise` : title;
}

/** Full <title>. Long names drop "Properly" so the brand isn't truncated. */
export function exerciseSearchTitle(slug: string, title: string): string {
  const name = exerciseSearchName(slug, title);
  const full = `${name}: How to Do It Properly | PhysioOnClick`;
  return full.length <= 70 ? full : `${name}: How to Do It | PhysioOnClick`;
}
