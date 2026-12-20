import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const account = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/lib/use-account-user", () => ({ useAccountUser: () => account.user }));
vi.mock("@/components/auth-panel", () => ({
  AuthPanel: ({ startWithSignup }: { startWithSignup?: boolean }) => <div>{startWithSignup ? "signup form" : "signin form"}</div>,
}));

import { AccountCta } from "@/components/exercise-library/account-cta";

describe("AccountCta", () => {
  it("opens sign up or sign in from the matching button", async () => {
    render(<AccountCta about="Clamshell (exercise)" />);
    await userEvent.click(screen.getByRole("button", { name: "Create free account" }));
    expect(screen.getByText("signup form")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("signin form")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reserve your visit" })).toBeInTheDocument();
  });

  it("points a signed-in visitor to their plan", () => {
    account.user = { uid: "u1" };
    render(<AccountCta about="x" />);
    expect(screen.getByRole("link", { name: "See my plan" })).toBeInTheDocument();
  });
});
