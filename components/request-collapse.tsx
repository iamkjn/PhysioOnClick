"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Phones: the full request stays closed behind one button, so the short
 * "Ask us to call you" form is the only form on the screen until someone asks
 * for the longer one. Wider screens show both side by side and never see the
 * button (the CSS does the hiding). The form stays mounted when closed, so
 * nothing typed is lost.
 */
export function RequestCollapse({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? "request-collapse request-collapse--open" : "request-collapse"}>
      <button
        type="button"
        className="button secondary request-collapse-toggle"
        aria-expanded={open}
        aria-controls="full-request-body"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Hide the full request" : label}
        <ChevronDown className="request-collapse-chevron" size={18} aria-hidden="true" />
      </button>
      <div id="full-request-body" className="request-collapse-body">
        {children}
      </div>
    </div>
  );
}
