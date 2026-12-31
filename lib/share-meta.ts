import type { Metadata } from "next";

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

/**
 * Give a page its own share preview (Facebook, WhatsApp, LinkedIn, X, Slack).
 * Pass the page's metadata, which must carry a title and description: the same
 * words become the og: and twitter: title and description, with the shared
 * image. Without this a page inherits the root layout's generic "PhysioOnClick"
 * preview, and every link shared from it looks the same.
 *
 * `path` is the page's own path ("/about"); metadataBase makes it absolute.
 */
export function withShare(meta: Metadata & { title: string; description: string }, path: string): Metadata {
  const { title, description } = meta;
  return {
    ...meta,
    openGraph: { ...shareDefaults, type: "website", title, description, url: path },
    twitter: { card: "summary_large_image", title, description, images: shareDefaults.images.map((image) => image.url) },
  };
}
