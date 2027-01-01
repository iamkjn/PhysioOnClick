import type { Metadata } from "next";

import { CountMeOut } from "@/components/count-me-out";

export const metadata: Metadata = {
  title: "Your own visits | PhysioOnClick",
  robots: { index: false, follow: false },
};

export default function CountMeOutPage() {
  return (
    <div className="site-shell">
      <section className="page-section">
        <CountMeOut />
      </section>
    </div>
  );
}
