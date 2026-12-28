import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const track = vi.fn();
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: (...a: unknown[]) => track(...a) }));

import { BookExitPrompt } from "@/components/book-exit-prompt";

function leaveThroughTop() {
  act(() => {
    fireEvent.mouseOut(document, { clientY: -2, relatedTarget: null });
  });
}

describe("BookExitPrompt", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    track.mockReset();
    window.sessionStorage.clear();
    window.localStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it("stays quiet in the first seconds on the page", () => {
    render(<BookExitPrompt />);
    leaveThroughTop();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks once on exit intent and records a one-tap answer", () => {
    render(<BookExitPrompt />);
    act(() => void vi.advanceTimersByTime(13_000));
    leaveThroughTop();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("booking_exit_prompt_shown", { source: "book_page" });
    fireEvent.click(screen.getByRole("button", { name: /not sure about the price/i }));
    expect(track).toHaveBeenCalledWith("booking_exit_reason", { source: "book_page", reason: "price" });
    expect(screen.getByText(/thank you/i)).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(3000));
    expect(screen.queryByRole("dialog")).toBeNull();
    leaveThroughTop();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not ask after a request was sent or when analytics are rejected", () => {
    window.sessionStorage.setItem("poc-request-sent", "1");
    const first = render(<BookExitPrompt />);
    act(() => void vi.advanceTimersByTime(13_000));
    leaveThroughTop();
    expect(screen.queryByRole("dialog")).toBeNull();
    first.unmount();
    window.sessionStorage.clear();
    window.localStorage.setItem("poc-cookie-consent", "denied");
    render(<BookExitPrompt />);
    act(() => void vi.advanceTimersByTime(13_000));
    leaveThroughTop();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
