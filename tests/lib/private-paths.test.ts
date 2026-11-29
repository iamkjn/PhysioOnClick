import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { trackGrowthEvent } from "@/lib/growth-tracking";
import { internalVisitGuardScript, isInternalLocation } from "@/lib/internal-paths";
import { isPrivateLinkPath, maskPrivatePath } from "@/lib/private-paths";

const TOKEN = "af911369026f49f88069ee6901e9e15e";

describe("maskPrivatePath", () => {
  it("removes the code from payment and receipt links", () => {
    expect(maskPrivatePath(`/pay/${TOKEN}`)).toBe("/pay");
    expect(maskPrivatePath(`/pay/${TOKEN}/`)).toBe("/pay");
    expect(maskPrivatePath("/book/receipt/cs_live_abc123")).toBe("/book/receipt");
  });

  it("leaves every other path alone", () => {
    for (const path of ["/", "/book", "/book/success", "/pay", "/payment-info", "/exercises/area/knee"]) {
      expect(maskPrivatePath(path)).toBe(path);
    }
  });

  it("knows which pages carry a private code in their address", () => {
    expect(isPrivateLinkPath(`/pay/${TOKEN}`)).toBe(true);
    expect(isPrivateLinkPath("/book/receipt/cs_live_abc123")).toBe(true);
    expect(isPrivateLinkPath("/book/success")).toBe(true);
    expect(isPrivateLinkPath("/book")).toBe(false);
  });
});

describe("visit statistics", () => {
  const sent: Blob[] = [];
  beforeEach(() => {
    sent.length = 0;
    window.localStorage.clear();
    window.sessionStorage.clear();
    Object.defineProperty(navigator, "sendBeacon", {
      configurable: true,
      value: vi.fn((_url: string, blob: Blob) => sent.push(blob) > 0),
    });
  });
  afterEach(() => window.history.replaceState({}, "", "/"));

  it("never sends the code, as the page or as the previous page", async () => {
    window.history.replaceState({}, "", `/pay/${TOKEN}?paid=1`);
    Object.defineProperty(document, "referrer", {
      configurable: true,
      get: () => `${window.location.origin}/book/receipt/cs_live_abc123`,
    });
    trackGrowthEvent("page_view");
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(sent[0]);
    });
    expect(JSON.parse(text)).toMatchObject({ path: "/pay", referrer: "/book/receipt" });
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain("cs_live_abc123");
    delete (document as unknown as Record<string, unknown>).referrer;
  });
});

describe("Google Analytics", () => {
  const originalPush = window.history.pushState;
  const originalReplace = window.history.replaceState;
  const dom = (globalThis as unknown as { jsdom: { reconfigure(o: { url: string }): void } }).jsdom;
  const LIVE = "https://physioonclick.co.uk";
  const off = () => (window as unknown as Record<string, unknown>)["ga-disable-G-ONE"];
  const run = () => new Function(internalVisitGuardScript(["G-ONE"]))();

  afterEach(() => {
    window.history.pushState = originalPush;
    window.history.replaceState = originalReplace;
    dom.reconfigure({ url: "http://localhost:3000/" });
  });

  it("is off on private link pages", () => {
    for (const pathname of [`/pay/${TOKEN}`, "/book/receipt/cs_live_abc123", "/book/success"]) {
      expect(isInternalLocation({ hostname: "physioonclick.co.uk", pathname })).toBe(true);
      dom.reconfigure({ url: `${LIVE}${pathname}` });
      run();
      expect(off()).toBe(true);
      window.history.pushState = originalPush;
      window.history.replaceState = originalReplace;
    }
  });

  it("stays off after leaving one, so the address isn't sent as the previous page", () => {
    dom.reconfigure({ url: `${LIVE}/book/success?session_id=cs_live_abc123` });
    run();
    window.history.pushState({}, "", "/pricing");
    expect(off()).toBe(true);
  });

  it("is off on a page opened from a private link page", () => {
    Object.defineProperty(document, "referrer", { configurable: true, get: () => `${LIVE}/pay/${TOKEN}` });
    dom.reconfigure({ url: `${LIVE}/contact` });
    run();
    expect(off()).toBe(true);
    delete (document as unknown as Record<string, unknown>).referrer;
  });
});
