"use client";

import { CookieSettingsLink } from "@/components/cookie-settings-link";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/structured-data";
import { GOOGLE_PROFILE_URL, GOOGLE_REVIEW_URL, SOCIAL_LINKS } from "@/lib/practice-contact";

export function SiteFooter() {
  // Hidden on the admin dashboard for the same reason as SiteHeader — the
  // marketing footer's patient links don't belong in the back office.
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;

  return (
    <footer className="footer simple-footer">
      <div className="site-shell footer-grid">
        <div>
          <Link className="footer-brand-link" href="/">
            <h3>PhysioOnClick</h3>
          </Link>
          <p>Evidence-based physiotherapy at home around Glasgow, or by video across the UK. HCPC registered, CSP member.</p>
        </div>
        <div>
          <h4>Quick links</h4>
          <Link href="/about">About</Link>
          <Link href="/services">Services</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <CookieSettingsLink />
          <Link href="/cancellation-policy">Cancellation &amp; Refunds</Link>
          <Link href="/medical-disclaimer">Medical Disclaimer</Link>
          <Link href="/professional-standards">Professional Standards</Link>
        </div>
        <div>
          <h4>Services</h4>
          <Link href="/services/musculoskeletal-physiotherapy">Musculoskeletal Physio</Link>
          <Link href="/services/post-surgical-rehabilitation">Post-Surgical Rehab</Link>
          <Link href="/services/neurological-rehabilitation">Neurological Rehab</Link>
          <Link href="/services/paediatric-physiotherapy">Paediatric Physio</Link>
          <Link href="/services/gait-and-mobility-assessment">Gait & Mobility Assessment</Link>
          <Link href="/services/online-rehab-programmes">Online Rehab Programmes</Link>
          <Link href="/fnd-physiotherapy-glasgow">FND physio at home, Glasgow</Link>
          <Link href="/parkinsons-physiotherapy-glasgow">Parkinson&apos;s physio at home, Glasgow</Link>
          <Link href="/stroke-physiotherapy-glasgow">Stroke physio at home, Glasgow</Link>
          <Link href="/post-operative-physiotherapy-glasgow">Post-operative physio, Glasgow</Link>
        </div>
        <div>
          <h4>Contact</h4>
          <Link href="/glasgow-physiotherapist">Glasgow home visits and online physio</Link>
          <Link href="/physiotherapy-home-visits-glasgow">Physio home visits: Glasgow &amp; surrounding areas</Link>
          <Link href="/locations">Areas we cover</Link>
          <Link href="/manual-therapy-glasgow">Manual therapy at home in Glasgow</Link>
          <Link href="/falls-prevention-physiotherapy-glasgow">Falls prevention physio, Glasgow</Link>
          <Link href="/elderly-physiotherapy-glasgow">Physio for older adults, Glasgow</Link>
          <Link href="/sports-injury-physiotherapy-glasgow">Sports injury physio, Glasgow</Link>
          <Link href="/chronic-pain-physiotherapy-glasgow">Long-term pain physio, Glasgow</Link>
          <Link href="/online-physiotherapy-scotland">Online physio in Scotland</Link>
          <Link href="/guides">Guides</Link>
          {PRACTICE_PHONE && PRACTICE_PHONE_HREF ? <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a> : null}
          <a href="mailto:hello@physioonclick.co.uk">hello@physioonclick.co.uk</a>
          <Link href="/contact">Contact form</Link>
        </div>
      </div>
      {/* The same four profiles as the schema sameAs (lib/practice-contact), plus the Google profile. */}
      <nav className="site-shell footer-social" aria-label="PhysioOnClick online">
        <span>Find us online:</span>
        {SOCIAL_LINKS.map((link) => (
          <a key={link.name} href={link.href} target="_blank" rel="me noopener noreferrer">
            {link.name}
          </a>
        ))}
        <a href={GOOGLE_PROFILE_URL} target="_blank" rel="noopener noreferrer">
          Google profile
        </a>
        <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">
          Leave a Google review
        </a>
      </nav>
      <div className="site-shell footer-fineprint">
        <span>&copy; {new Date().getFullYear()} PhysioOnClick</span>
        {/* Required reciprocal link for the UK Health Centre directory listing.
            nofollow: it's a listing requirement, not an editorial endorsement. */}
        <a
          href="https://www.healthcentre.org.uk/"
          target="_blank"
          rel="nofollow noopener noreferrer"
        >
          UK Health Centre Registered
        </a>
      </div>
    </footer>
  );
}
