import { LibraryCopyrightNotice } from "@/components/exercise-library/library-copyright-notice";
import { PlanAccountSync } from "@/components/exercise-library/plan-account-sync";
import { PlanTray } from "@/components/exercise-library/plan-tray";

// Wraps every /exercises/** route (and nothing else) so the sticky "my plan"
// tray sits at the end of page flow on the library index, the condition hubs
// and every exercise page. Server component - the tray itself is the only
// client boundary and renders null until the visitor has saved something.
export default function ExercisesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <LibraryCopyrightNotice />
      <PlanTray />
      <PlanAccountSync />
    </>
  );
}
