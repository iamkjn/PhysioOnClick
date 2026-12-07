import type { Metadata } from "next";

// The page itself is a client component, so its metadata lives here.
// Keeps the post-payment page out of search results.
export const metadata: Metadata = {
  robots: { index: false, follow: false }
};

export default function BookingSuccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
