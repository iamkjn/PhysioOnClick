import type { Metadata } from "next";
import { RequestPage } from "@/components/request-page";
import { PAYMENT_CHOICE_SHORT } from "@/lib/home-visit-pricing";
import { founder } from "@/lib/site-data";

const TITLE = "Request a physiotherapy appointment";
const DESCRIPTION = `Tell us when suits you; ${founder.name}, HCPC-registered physiotherapist, will call to confirm a home visit or video appointment. ${PAYMENT_CHOICE_SHORT}`;

export const metadata: Metadata = {
  title: "Request an Appointment | PhysioOnClick",
  description: DESCRIPTION,
  alternates: { canonical: "/request-visit" },
  // A form, not content: kept out of search results. The home-visits page ranks instead.
  robots: { index: false, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/request-visit",
    type: "website",
    siteName: "PhysioOnClick",
    locale: "en_GB",
    images: [{ url: "/og-home-visits.png", width: 1200, height: 630, alt: "PhysioOnClick home physiotherapy in Glasgow" }],
  },
};

export default function RequestVisitPage() {
  return <RequestPage />;
}
