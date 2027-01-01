// lib/internal-paths.ts
//
// Visits that are the practice's own, not patients': the admin area, and any copy
// of the site that isn't the live one (dev.physioonclick.co.uk, localhost). These
// must not count in Google Analytics, and admin URLs carry patient and booking ids.
//
// Payment and receipt pages are left out too: their address is a private code
// (lib/private-paths.ts), and Google's tag would send the whole address.
//
// Shared by lib/analytics.ts (Firebase Analytics calls) and components/analytics.tsx
// (the gtag.js tag, which sends its own automatic page views).

import { INTERNAL_DEVICE_KEY } from "./internal-device";
import { isPrivateLinkPath } from "./private-paths";

const LIVE_HOSTNAME = "physioonclick.co.uk";

export function isInternalLocation({ hostname, pathname }: Pick<Location, "hostname" | "pathname">): boolean {
  return (
    hostname !== LIVE_HOSTNAME ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    isPrivateLinkPath(pathname)
  );
}

/**
 * Inline script that switches Google Analytics off during internal visits, using
 * Google's own per-property opt-out flag (`window['ga-disable-<measurement id>']`),
 * which gtag.js and Firebase both honour.
 *
 * It has to run before gtag.js loads, and it wraps pushState/replaceState rather
 * than waiting for a React effect, because gtag.js sends a page view from its own
 * history listener and would otherwise record the /admin navigation first.
 */
export function internalVisitGuardScript(measurementIds: string[]): string {
  return `
    (function () {
      var ids = ${JSON.stringify(measurementIds)};
      function isPrivate(path) {
        return path === '/book/success' || path.indexOf('/pay/') === 0 || path.indexOf('/book/receipt/') === 0;
      }
      // Once a private link has been on screen, stay off until the next full page
      // load: Google also sends the previous page's address.
      var seenPrivate = false;
      try { seenPrivate = isPrivate(new URL(document.referrer).pathname); } catch (e) {}
      // The owner's own device (/count-me-out): off for every page of the visit.
      var ownDevice = false;
      try { ownDevice = window.localStorage.getItem(${JSON.stringify(INTERNAL_DEVICE_KEY)}) === '1'; } catch (e) {}
      function sync() {
        var path = window.location.pathname;
        seenPrivate = seenPrivate || isPrivate(path);
        var off = window.location.hostname !== ${JSON.stringify(LIVE_HOSTNAME)} ||
          path === '/admin' || path.indexOf('/admin/') === 0 || seenPrivate || ownDevice;
        ids.forEach(function (id) { window['ga-disable-' + id] = off; });
      }
      sync();
      ['pushState', 'replaceState'].forEach(function (name) {
        var original = window.history[name];
        window.history[name] = function () {
          var result = original.apply(this, arguments);
          sync();
          return result;
        };
      });
      window.addEventListener('popstate', sync);
    })();
  `;
}
