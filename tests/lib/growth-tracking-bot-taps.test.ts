import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MIN_HUMAN_TAP_MS, trackGrowthEvent } from "@/lib/growth-tracking";

const send = vi.fn((_url: string, _body: Blob) => true);

function openFor(ms: number) {
  vi.spyOn(performance, "now").mockReturnValue(ms);
}

describe("bot contact taps", () => {
  beforeEach(() => {
    send.mockClear();
    window.localStorage.clear();
    Object.defineProperty(navigator, "sendBeacon", { value: send, configurable: true });
    Object.defineProperty(navigator, "webdriver", { value: false, configurable: true });
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(["call_click", "whatsapp_click", "email_click"] as const)("drops an instant %s", (event) => {
    openFor(MIN_HUMAN_TAP_MS - 1);
    trackGrowthEvent(event);
    expect(send).not.toHaveBeenCalled();
  });

  it("counts a tap after a few seconds", () => {
    openFor(MIN_HUMAN_TAP_MS);
    trackGrowthEvent("whatsapp_click");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("drops taps from an automated browser", () => {
    openFor(60_000);
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    trackGrowthEvent("email_click");
    expect(send).not.toHaveBeenCalled();
  });

  it("still counts other events straight away", () => {
    openFor(0);
    trackGrowthEvent("page_view");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
