import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";

import { BookExitPrompt } from "@/components/book-exit-prompt";
import { RequestPage } from "@/components/request-page";

export const metadata: Metadata = withShare({
  alternates: { canonical: "/book" },
  title: "Book an Appointment | PhysioOnClick",
  description:
    "Request a physiotherapy home visit in Glasgow or a video appointment and pay after your session. Nothing to pay to ask."
}, "/book");

export default function BookPage() {
  return (
    <>
      <RequestPage source="book_page" contactSource="book_page_top" />
      <BookExitPrompt />
    </>
  );
}
