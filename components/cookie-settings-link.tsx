"use client";

/** Footer link: shows the cookie choice again (it appears at the top of the page on phones). */
export function CookieSettingsLink() {
  return (
    <button
      type="button"
      className="footer-link-button"
      onClick={() => {
        window.dispatchEvent(new Event("poc-cookie-reopen"));
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      Cookie settings
    </button>
  );
}
