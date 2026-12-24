import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const account = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/lib/use-account-user", () => ({ useAccountUser: () => account.user }));
vi.mock("@/components/auth-panel", () => ({ AuthPanel: () => <div>sign-in form</div> }));

import { AddToPlanButton } from "@/components/exercise-library/add-to-plan-button";
import { DownloadPlanButton } from "@/components/exercise-library/download-plan-button";
import { getPlan } from "@/lib/exercise-plan-store";

beforeEach(() => {
  window.localStorage.clear();
  account.user = null;
});

describe("saving and printing need an account", () => {
  it("asks a signed-out visitor to sign up and saves nothing yet", async () => {
    render(<AddToPlanButton exerciseSlug="clamshell" exerciseTitle="Clamshell" />);
    await userEvent.click(screen.getByRole("button", { name: /add to my plan/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent("sign-in form");
    expect(getPlan()).toEqual([]);
  });

  it("saves straight away when signed in", async () => {
    account.user = { uid: "u1" };
    render(<AddToPlanButton exerciseSlug="clamshell" exerciseTitle="Clamshell" />);
    await userEvent.click(screen.getByRole("button", { name: /add to my plan/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(getPlan()).toEqual(["clamshell"]);
  });

  it("asks a signed-out visitor to sign up before any PDF request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<DownloadPlanButton slugs={["clamshell"]} />);
    await userEvent.click(screen.getByRole("button", { name: /download pdf/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    // Only visit statistics may be sent; no PDF request.
    const urls = fetchSpy.mock.calls.map(([input]) => String(input));
    expect(urls.filter((url) => !url.includes("/api/growth/track"))).toEqual([]);
  });
});

import { SignupNudge } from "@/components/exercise-library/signup-nudge";

describe("free-account nudge on exercise pages", () => {
  it("shows to a signed-out visitor and opens the sign-up box", async () => {
    render(<SignupNudge exerciseSlug="clamshell" />);
    expect(screen.getByText(/free account/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /create one/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent("sign-in form");
  });

  it("is hidden once signed in", () => {
    account.user = { uid: "u1" };
    render(<SignupNudge exerciseSlug="clamshell" />);
    expect(screen.queryByText(/free account/i)).toBeNull();
  });

  it("is hidden while the sign-in state is still loading", () => {
    account.user = undefined;
    render(<SignupNudge exerciseSlug="clamshell" />);
    expect(screen.queryByText(/free account/i)).toBeNull();
  });
});
