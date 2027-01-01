import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INTERNAL_DEVICE_KEY, isInternalDevice, setInternalDevice } from "@/lib/internal-device";
import { internalVisitGuardScript } from "@/lib/internal-paths";
import { trackGrowthEvent } from "@/lib/growth-tracking";

const beacon = vi.fn(() => true);
const flag = (id: string) => (window as unknown as Record<string, unknown>)[`ga-disable-${id}`];

describe("the don't-count-this-device switch", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    beacon.mockClear();
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
  });
  afterEach(() => window.localStorage.clear());

  it("is off until someone turns it on, and can be turned off again", () => {
    expect(isInternalDevice()).toBe(false);
    setInternalDevice(true);
    expect(window.localStorage.getItem(INTERNAL_DEVICE_KEY)).toBe("1");
    expect(isInternalDevice()).toBe(true);
    setInternalDevice(false);
    expect(window.localStorage.getItem(INTERNAL_DEVICE_KEY)).toBeNull();
    expect(isInternalDevice()).toBe(false);
  });

  it("stops Growth counting this device, and forgets its visitor id", () => {
    trackGrowthEvent("page_view");
    expect(beacon).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("poc-growth-session-id")).toBeTruthy();
    beacon.mockClear();

    setInternalDevice(true);
    expect(window.localStorage.getItem("poc-growth-session-id")).toBeNull();
    trackGrowthEvent("page_view");
    trackGrowthEvent("visit_request_started", { source: "book_page" });
    expect(beacon).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("poc-growth-session-id")).toBeNull();
  });

  it("counts the device again once it is switched back", () => {
    setInternalDevice(true);
    setInternalDevice(false);
    trackGrowthEvent("page_view");
    expect(beacon).toHaveBeenCalledTimes(1);
  });

  it("switches Google Analytics off for this device before gtag.js loads", () => {
    (globalThis as unknown as { jsdom: { reconfigure(o: { url: string }): void } }).jsdom.reconfigure({
      url: "https://physioonclick.co.uk/",
    });
    new Function(internalVisitGuardScript(["G-ONE"]))();
    expect(flag("G-ONE")).toBe(false);

    setInternalDevice(true);
    new Function(internalVisitGuardScript(["G-ONE"]))();
    expect(flag("G-ONE")).toBe(true);
    (globalThis as unknown as { jsdom: { reconfigure(o: { url: string }): void } }).jsdom.reconfigure({
      url: "http://localhost:3000/",
    });
  });
});
