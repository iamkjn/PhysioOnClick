import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: vi.fn(), currentVisitSource: () => ({ channel: "direct" }) }));

import { QuickQueryForm } from "@/components/quick-query-form";
import { FREE_CHAT_ABOUT, FREE_CHAT_LEAD, FREE_CHAT_NOTE } from "@/lib/free-chat";

const fetchMock = vi.fn();

function fillAndSend(note?: string) {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Jane Smith" } });
  fireEvent.change(screen.getByLabelText("Contact number"), { target: { value: "07123 456789" } });
  if (note) fireEvent.change(screen.getByLabelText(/Your question/), { target: { value: note } });
  fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the privacy policy/ }));
  fireEvent.click(screen.getByRole("button", { name: "Ring me back" }));
}

const sentBody = () => JSON.parse(String(fetchMock.mock.calls[0][1].body));

describe("QuickQueryForm free first chat", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("shows no free-chat box unless the page offers it (the /book page keeps its form as it was)", () => {
    render(<QuickQueryForm />);
    expect(screen.queryByRole("checkbox", { name: /free 15-minute chat/i })).toBeNull();
  });

  it("offers the free chat, unticked, with the approved wording", () => {
    render(<QuickQueryForm offerFreeChat />);
    const box = screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ });
    expect(box).not.toBeChecked();
    expect(screen.getByText(`${FREE_CHAT_LEAD}.`)).toBeInTheDocument();
  });

  it("sends a plain call-back request when the box is not ticked", async () => {
    render(<QuickQueryForm offerFreeChat />);
    fillAndSend("My knee hurts");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sentBody().note).toBe("My knee hurts");
    expect(sentBody().quick).toBe(true);
  });

  it("puts the free-chat line first in the note when the box is ticked, using the same call-back route", async () => {
    render(<QuickQueryForm offerFreeChat />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ }));
    fillAndSend("My knee hurts");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/visit-request");
    expect(sentBody().note).toBe(`${FREE_CHAT_NOTE}\nMy knee hurts`);
    expect(sentBody().quick).toBe(true);
  });

  it("still sends the free-chat line when there is no question", async () => {
    render(<QuickQueryForm offerFreeChat />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ }));
    fillAndSend();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sentBody().note).toBe(FREE_CHAT_NOTE);
  });

  it("arrives ticked, without an About line, from the free-chat link", async () => {
    window.history.replaceState(null, "", `/request-visit?about=${encodeURIComponent(FREE_CHAT_ABOUT)}`);
    render(<QuickQueryForm offerFreeChat />);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ })).toBeChecked());
    expect((screen.getByLabelText(/Your question/) as HTMLTextAreaElement).value).toBe("");
  });

  it("keeps other ?about= topics as an About line and leaves the box unticked", async () => {
    window.history.replaceState(null, "", "/request-visit?about=Knee%20pain");
    render(<QuickQueryForm offerFreeChat />);
    await waitFor(() => expect((screen.getByLabelText(/Your question/) as HTMLTextAreaElement).value).toBe("About: Knee pain\n"));
    expect(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ })).not.toBeChecked();
  });

  it("remembers the tick if the visitor reads the privacy policy and comes back", async () => {
    const { unmount } = render(<QuickQueryForm offerFreeChat />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ }));
    unmount();
    render(<QuickQueryForm offerFreeChat />);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ })).toBeChecked());
  });

  it("makes room in the question box for the added line, so the note never goes over 500", () => {
    render(<QuickQueryForm offerFreeChat />);
    const question = screen.getByLabelText(/Your question/) as HTMLTextAreaElement;
    expect(question.maxLength).toBe(500);
    fireEvent.click(screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ }));
    expect(question.maxLength).toBe(500 - FREE_CHAT_NOTE.length - 1);
  });
});
