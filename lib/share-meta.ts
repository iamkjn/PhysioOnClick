// Next replaces the whole openGraph object when a page sets its own, so pages
// spread this in to keep the share image, site name and locale.
export const shareDefaults = {
  siteName: "PhysioOnClick",
  locale: "en_GB",
  images: [
    {
      url: "/og-home-visits.png",
      width: 1200,
      height: 630,
      alt: "PhysioOnClick — home visits around Glasgow and video physiotherapy UK-wide",
    },
  ],
};
