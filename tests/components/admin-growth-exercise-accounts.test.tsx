import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const rows = [
  { event: "exercise_plan_saved", sessionId: "a" },
  { event: "exercise_plan_saved", sessionId: "a" },
  { event: "exercise_plan_saved", sessionId: "b" },
  { event: "account_created", sessionId: "a" },
  { event: "account_created", sessionId: "x", params: { source: "smoke_test" } },
];
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  getDocs: vi.fn(async () => ({ docs: rows.map((r) => ({ data: () => r })) })),
}));

import { ExerciseAccountStats } from "@/components/admin-growth-exercise-accounts";

describe("ExerciseAccountStats", () => {
  it("counts each person once, for the day and in total", async () => {
    render(<ExerciseAccountStats events={rows.slice(0, 2)} phrase="today" savedHref="/s" accountsHref="/a" />);
    expect(screen.getByRole("link", { name: /added to their plan today\s*1/ })).toBeInTheDocument();
    expect(await screen.findByText("2 since tracking started")).toBeInTheDocument();
    expect(screen.getByText("1 since tracking started")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /signed up today\s*0/ })).toBeInTheDocument();
  });
});
