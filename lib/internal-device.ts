// The owner's own phones and computers. A device that has opted out here is never
// counted: no Growth events, no Google Analytics. It is a per-device flag kept in
// that browser's local storage, switched on and off at /count-me-out.
//
// Standalone on purpose (no imports): lib/growth-tracking.ts, lib/analytics.ts and
// lib/internal-paths.ts all read it, so it must not depend on any of them.

export const INTERNAL_DEVICE_KEY = "poc-internal-device";

// Growth's own storage keys (lib/growth-tracking.ts). Turning the switch on drops
// the visitor id so nothing from before can be linked to this device afterwards.
const GROWTH_SESSION_KEY = "poc-growth-session-id";
const GROWTH_SOURCE_KEY = "poc-growth-source";

export function isInternalDevice(): boolean {
  try {
    return window.localStorage.getItem(INTERNAL_DEVICE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setInternalDevice(on: boolean) {
  try {
    if (on) {
      window.localStorage.setItem(INTERNAL_DEVICE_KEY, "1");
      window.localStorage.removeItem(GROWTH_SESSION_KEY);
      window.sessionStorage.removeItem(GROWTH_SOURCE_KEY);
    } else {
      window.localStorage.removeItem(INTERNAL_DEVICE_KEY);
    }
  } catch {
    // Storage blocked: nothing could be kept, so nothing is counted from here either.
  }
}
