import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const track = vi.fn();
vi.mock("@/lib/growth-tracking", () => ({
  trackGrowthEvent: (...a: unknown[]) => track(...a),
  currentVisitSource: () => ({ channel: "direct", referrerHost: "" }),
}));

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

  it("never pops up over the form on a phone, however long someone sits idle", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("hover: none"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    try {
      render(<BookExitPrompt />);
      act(() => void vi.advanceTimersByTime(120_000));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(track).not.toHaveBeenCalledWith("booking_exit_prompt_shown", expect.anything());
    } finally {
      window.matchMedia = original;
    }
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

  it("lets someone leave their number to be rung, and then stops asking", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
    vi.stubGlobal("fetch", fetchMock);
    window.sessionStorage.setItem("poc-partial-lead", "abcd1234-abcd-1234-abcd-1234567890ab");
    render(<BookExitPrompt />);
    act(() => void vi.advanceTimersByTime(13_000));
    leaveThroughTop();
    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: "John Smith" } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: "07518 953611" } });
    fireEvent.click(screen.getByRole("checkbox"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /ring me/i }));
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toMatchObject({
      name: "John Smith", phone: "07518 953611", quick: true, consent: true, partialId: "abcd1234-abcd-1234-abcd-1234567890ab",
    });
    expect(track).toHaveBeenCalledWith("exit_callback_sent", { source: "book_page" });
    expect(screen.getByText(/we.ll ring you/i)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("will not send without a number or the tick", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<BookExitPrompt />);
    act(() => void vi.advanceTimersByTime(13_000));
    leaveThroughTop();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /ring me/i }));
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
