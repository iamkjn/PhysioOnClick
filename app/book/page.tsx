import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";

import { BookExitPrompt } from "@/components/book-exit-prompt";
import { BookingRequest } from "@/components/booking-request";
import { ContactOptions } from "@/components/contact-options";

export const metadata: Metadata = withShare({
  alternates: { canonical: "/book" },
  title: "Book an Appointment | PhysioOnClick",
  description:
    "Request a physiotherapy home visit in Glasgow or a video appointment and pay after your session. Nothing to pay to ask."
}, "/book");

export default function BookPage() {
  return (
    <div className="site-shell">
      <section className="page-section">
<ContactOptions
          topic="home-visit"
          source="book_page_top"
          lead="Rather talk first? Message us on WhatsApp or call, and we'll reply the same day."
        />
        <BookingRequest source="book_page" />
        <BookExitPrompt />
      </section>
    </div>
  );
}
