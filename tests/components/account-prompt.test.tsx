import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { AccountPrompt } from "@/components/exercise-library/account-prompt";

describe("AccountPrompt", () => {
  it("opens on create account, with a way back to sign in", () => {
    render(<AccountPrompt reason="Create an account to save exercises." onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Create free account" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use sign in" })).toBeInTheDocument();
  });
});
