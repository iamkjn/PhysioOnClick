import type { Metadata } from "next";

import { BookingRequest } from "@/components/booking-request";

export const metadata: Metadata = {
  alternates: { canonical: "/book" },
  title: "Book an Appointment | PhysioOnClick",
  description:
    "Request a physiotherapy home visit in Glasgow or a video appointment and pay after your session. Nothing to pay to ask."
};

export default function BookPage() {
  return (
    <div className="site-shell">
      <section className="page-section">
        <BookingRequest source="book_page" />
      </section>
    </div>
  );
}
