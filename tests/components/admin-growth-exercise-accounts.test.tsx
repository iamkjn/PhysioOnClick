import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ExerciseAccountStats } from "@/components/admin-growth-exercise-accounts";

const rows = [
  { event: "exercise_plan_saved", sessionId: "a" },
  { event: "exercise_plan_saved", sessionId: "a" },
  { event: "exercise_plan_saved", sessionId: "b" },
  { event: "account_created", sessionId: "x", params: { source: "smoke_test" } },
];

describe("ExerciseAccountStats", () => {
  it("counts each person once and hides cards with nothing to show", () => {
    render(<ExerciseAccountStats events={rows} phrase="today" savedHref="/s" accountsHref="/a" />);
    expect(screen.getByRole("link", { name: /added to their plan today\s*2/ })).toBeInTheDocument();
    expect(screen.queryByText(/signed up today/)).not.toBeInTheDocument();
    expect(screen.queryByText(/since tracking started/)).not.toBeInTheDocument();
  });
});
