"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MapPin, ShieldCheck, UserRound } from "lucide-react";

import { track } from "@/lib/analytics";
import { filledFieldNames, postcodeDistrict, useAbandonTracking } from "@/lib/abandon-tracking";
import { currentVisitSource, trackGrowthEvent } from "@/lib/growth-tracking";
import { isCoveredPostcode, outwardCode } from "@/lib/home-visit-area";
import { formatPounds, sessionPricePence } from "@/lib/home-visit-pricing";
import { normalisePostcode } from "@/lib/home-visit";
import { PARTIAL_ID_KEY } from "@/lib/partial-lead";
import { postTown } from "@/lib/post-town";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import {
  DAY_PARTS,
  DEFAULT_GENDER,
  GENDERS,
  REQUEST_FIELDS,
  REQUEST_POSTCODE_KEY,
  VISIT_CONCERNS,
  VISIT_NOTE_MAX,
  dateLabel,
  optionLabel,
  visitRequestErrorFields,
  visitRequestErrors,
  type RequestField,
  type RequestVisitType,
} from "@/lib/visit-request";

// Three short screens: where, who to ring, then the tick boxes. A video appointment needs no
// address, so it has two. Everything we can ask on the call waits behind "Add more details" on
// the last, and the practice agrees the day and time when it rings.
type Step = "location" | "contact" | "consent";
const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/;
const STEPS: Record<Step, { title: string; question: string; Icon: typeof MapPin; fields: RequestField[] }> = {
  location: {
    title: "Your location",
    question: "Type your postcode and we’ll tell you if we can come to you.",
    Icon: MapPin,
    fields: ["postcode"],
  },
  contact: { title: "Your contact", question: "Who should we ask for, and what number reaches you?", Icon: UserRound, fields: ["name", "phone"] },
  consent: {
    title: "Almost done",
    question: "Please read and agree before sending. We’ll ask for anything else when we ring you.",
    Icon: ShieldCheck,
    fields: [],
  },
};

/** Optional, and asked on the call anyway: shown only once "Add more details" is opened. */
const MORE_FIELDS: RequestField[] = [
  "preferredDate", "preferredTime", "town", "gender", "dateOfBirth", "email", "emergencyPhone", "note",
];

const EMPTY = {
  concern: "",
  postcode: "",
  town: "",
  address: "",
  preferredDate: "",
  preferredTime: "",
  name: "",
  gender: "",
  dateOfBirth: "",
  phone: "",
  email: "",
  emergencyName: "",
  emergencyPhone: "",
  note: "",
};
type Values = typeof EMPTY;

/**
 * True once something has been chosen or typed under "Add more details". The topic note a
 * service page starts ("About: ...") does not count: nobody typed it. Nor does the town,
 * which is filled in from the postcode.
 */
function hasMoreDetails(values: Values, about?: string): boolean {
  const topic = about ? `About: ${about}` : "";
  const note = (values.note ?? "").trim();
  return Boolean(
    values.concern ||
      values.preferredDate ||
      values.preferredTime ||
      values.address ||
      values.gender ||
      values.dateOfBirth ||
      values.email ||
      values.emergencyName ||
      values.emergencyPhone ||
      (note && note !== topic),
  );
}

/**
 * The half-filled request, kept in this tab only so reading a policy and
 * pressing back returns to the same step. Cleared once sent; the browser drops
 * it when the tab closes. Never sent anywhere.
 */
const DRAFT_KEY = "poc-request-form";
type Draft = { step: Step; visitType: RequestVisitType; values: Values; agreed: boolean[] };

function readDraft(): Draft | null {
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    return draft && draft.step in STEPS && draft.values ? draft : null;
  } catch {
    return null;
  }
}

/** Tomorrow in UK time: home visits need 24 hours' notice. */
function tomorrow(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(Date.now() + 86_400_000));
}

/**
 * Booking request with nothing to pay up front and no account. The patient
 * gives a postcode, a name and a number; the practice rings to agree the day
 * and time, and takes payment after the session.
 */
export function VisitRequestForm({ source = "request_visit_page" }: { source?: string }) {
  const [step, setStep] = useState<Step>("location");
  const [visitType, setVisitType] = useState<RequestVisitType>("home");
  const [values, setValues] = useState<Values>(EMPTY);
  const [agreed, setAgreed] = useState([false, false, false]);
  const [errors, setErrors] = useState<Partial<Record<RequestField, string>>>({});
  const [consentError, setConsentError] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [serverError, setServerError] = useState("");
  const [minDate, setMinDate] = useState("");
  const [restored, setRestored] = useState(false);
  // "Add more details" on the last screen: closed until asked for, or until it has a problem to show.
  const [moreOpen, setMoreOpen] = useState(false);
  // Set by the first thing typed, so a page that was only opened is not counted as a request begun.
  const [engaged, setEngaged] = useState(false);
  // A postcode we don't visit is pointed at a video appointment. This holds the district (such as "KY5") of
  // a patient who asked to keep the home-visit request anyway, so correcting a typo in the rest of the
  // postcode does not ask again, while a different district does.
  const [homeAnyway, setHomeAnyway] = useState("");
  const honeypot = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const startedRef = useRef(false);
  // The town we filled in ourselves, so a typed one is never overwritten.
  const autoTown = useRef("");
  const movedRef = useRef(false);
  // The district whose video offer has been counted, so editing a postcode never counts it twice.
  const offeredFor = useRef("");

  const video = visitType === "video";
  const steps = (Object.keys(STEPS) as Step[]).filter((s) => !(video && s === "location"));
  const index = steps.indexOf(step);
  // Past the first screen, or something typed: worth keeping and worth counting if they leave.
  const touched = engaged || index > 0;
  const { title, question, Icon } = STEPS[step];

  function set(key: keyof Values, value: string) {
    setEngaged(true);
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  // Logged once, so the Growth tab can tell "read it and left" from "started
  // and gave up". Never the concern or anything typed.
  function markStarted(at: string) {
    if (startedRef.current) return;
    startedRef.current = true;
    trackGrowthEvent("visit_request_started", { source, step: at });
  }

  // ?visit=video preselects video; ?about= (service, price and exercise pages)
  // starts the note; the homepage postcode check hands over via sessionStorage
  // so a postcode never goes in a URL.
  useEffect(() => {
    const earliest = tomorrow();
    setMinDate(earliest);
    const params = new URLSearchParams(window.location.search);
    const draft = readDraft();
    const visit = params.get("visit");
    // The online-appointment links carry a service and no visit type.
    const wantsVideo = visit === "video" || (visit !== "home" && params.has("service"));
    if (draft) {
      const restoredType = wantsVideo ? "video" : draft.visitType;
      // A video request has no address screen, so a request left on that screen carries on at the next one.
      setStep(restoredType === "video" && draft.step === "location" ? "contact" : draft.step);
      setVisitType(restoredType);
      setAgreed(draft.agreed);
      setEngaged(true);
    } else if (wantsVideo) {
      setVisitType("video");
      // No address screen for video, so it starts on the contact screen.
      setStep("contact");
    }
    const about = params.get("about")?.trim().slice(0, 120);
    // A half-filled "Add more details" comes back open, so nothing typed there is hidden.
    if (draft && hasMoreDetails(draft.values, about)) setMoreOpen(true);
    let saved = "";
    try {
      // A postcode just typed on the homepage wins, and is used once.
      saved = window.sessionStorage.getItem(REQUEST_POSTCODE_KEY) ?? "";
      window.sessionStorage.removeItem(REQUEST_POSTCODE_KEY);
    } catch {
      // Storage blocked: they type it again.
    }
    setValues((current) => {
      const base = { ...current, ...draft?.values };
      return {
        ...base,
        note: base.note || (about ? `About: ${about}\n` : ""),
        postcode: saved || base.postcode,
        // A day picked earlier that has since passed is dropped: nothing is chosen for them.
        preferredDate: base.preferredDate >= earliest ? base.preferredDate : "",
      };
    });
    setRestored(true);
  }, []);

  useEffect(() => {
    // Nothing to keep until they have done something.
    if (!restored || state === "sent" || !touched) return;
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, visitType, values, agreed }));
    } catch {
      // Storage blocked: the form still works, it just isn't remembered.
    }
  }, [restored, state, touched, step, visitType, values, agreed]);

  useEffect(() => {
    if (!movedRef.current) return;
    headingRef.current?.focus();
    headingRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [step]);

  useEffect(() => {
    if (state !== "sent") return;
    doneRef.current?.focus();
    doneRef.current?.scrollIntoView?.({ block: "center" });
  }, [state]);

  // Gender starts on "prefer not to say" under "Add more details". Kept out of `values` so the
  // unfinished-request tracking still lists only what someone actually filled in. Nothing else is
  // ticked for them: the condition is health information, and the day and time are agreed on the
  // call, so a request that skips them says so instead of recording an answer they never gave.
  const gender = values.gender || DEFAULT_GENDER;
  const chosen: Partial<Record<keyof Values, string>> = { gender };
  const normalised = normalisePostcode(values.postcode.trim());
  const postcodeComplete = FULL_POSTCODE.test(normalised);
  const covered = video || (postcodeComplete && isCoveredPostcode(normalised));
  // A home-visit request from a postcode we don't visit goes to video, unless they ask to keep it.
  const district = postcodeComplete ? outwardCode(normalised) : "";
  const steerToVideo = postcodeComplete && !covered && homeAnyway !== district;

  // Where an unfinished request was left: the step, which fields had something
  // in them (names only), and the postcode's first half. Not sent once it is
  // submitted, and not for someone who has not begun.
  useAbandonTracking("visit_request_abandoned", restored && state !== "sent" && touched, () => ({
    source,
    step,
    visit_type: visitType,
    filled: filledFieldNames(values),
    postcode_district: postcodeComplete ? postcodeDistrict(normalised) : "",
    covered: postcodeComplete ? covered : null,
  }));

  // Fill "Town / city" from a complete postcode (typed, or carried from the homepage).
  useEffect(() => {
    if (!postcodeComplete) return;
    const town = postTown(normalised);
    setValues((current) => {
      if (current.town && current.town !== autoTown.current) return current;
      autoTown.current = town;
      return { ...current, town };
    });
    if (town) setErrors((current) => ({ ...current, town: undefined }));
  }, [normalised, postcodeComplete]);

  // Counted once per district: a postcode we don't visit was shown the video offer.
  useEffect(() => {
    if (step !== "location" || !steerToVideo || offeredFor.current === district) return;
    offeredFor.current = district;
    trackGrowthEvent("visit_request_video_offered", { source, postcode_district: district });
  }, [step, steerToVideo, district, source]);

  function go(direction: 1 | -1) {
    const next = steps[index + direction];
    if (!next) return;
    movedRef.current = true;
    // Which step they reached, so the Growth tab shows where people stop. Never what they typed.
    if (direction === 1) trackGrowthEvent("visit_request_step", { source, step: next });
    setStep(next);
  }

  /** True when this step's fields are fine; otherwise shows and focuses them. */
  function check(fields: RequestField[]): boolean {
    const all = visitRequestErrors({ ...values, visitType });
    const found: Partial<Record<RequestField, string>> = {};
    for (const f of fields) if (all[f]) found[f] = all[f];
    if (values.preferredDate && minDate && values.preferredDate < minDate && fields.includes("preferredDate")) {
      found.preferredDate = "Choose tomorrow or later. For today, please call us.";
    }
    setErrors(found);
    const first = REQUEST_FIELDS.find((f) => found[f]);
    if (!first) return true;
    trackGrowthEvent("visit_request_error", {
      source,
      step,
      fields: visitRequestErrorFields({ ...values, visitType }, found),
      postcode_district: postcodeComplete ? postcodeDistrict(normalised) : "",
    });
    const target = formRef.current?.querySelector<HTMLElement>(`#visit-${first}, [name="${first}"]`);
    // A problem under "Add more details" has to open it, or there is nothing to focus.
    const more = target?.closest("details");
    if (more && !more.open) more.open = true;
    target?.focus();
    return false;
  }

  /** Our own id for this visitor's unfinished request, kept in this tab. */
  function partialId(): string {
    try {
      let id = window.sessionStorage.getItem(PARTIAL_ID_KEY) ?? "";
      if (!/^[a-z0-9-]{16,48}$/i.test(id)) {
        id = (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`).toLowerCase();
        window.sessionStorage.setItem(PARTIAL_ID_KEY, id);
      }
      return id;
    } catch {
      return "";
    }
  }

  // From the contact step on, a valid name and number are kept so the practice
  // can ring someone who gets stuck. Sent again as each step is passed.
  function savePartial(at: Step, type: RequestVisitType = visitType) {
    const id = partialId();
    if (!id) return;
    void fetch("/api/visit-request/partial", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        partialId: id,
        name: values.name,
        phone: values.phone,
        concern: values.concern,
        visitType: type,
        postcode: values.postcode,
        town: values.town,
        preferredDate: values.preferredDate,
        step: at,
        hp_ref: honeypot.current?.value ?? "",
        channel: currentVisitSource().channel,
      }),
    }).catch(() => undefined);
  }

  /** Video, which has no address screen: the request carries on at the contact screen. */
  function toVideo() {
    markStarted("location");
    setVisitType("video");
    setErrors({});
    movedRef.current = true;
    trackGrowthEvent("visit_request_step", { source, step: "contact" });
    setStep("contact");
  }

  /** The route for a postcode we don't visit. Nothing but the postcode is known yet, so nothing is kept as unfinished. */
  function chooseVideo() {
    trackGrowthEvent("visit_request_video_chosen", { source, postcode_district: district });
    toVideo();
  }

  /** From the contact screen of a video request back to a home visit, which needs the postcode. */
  function preferHome() {
    // A postcode we don't visit, typed before choosing video: asking for a home visit is asking to keep it.
    if (postcodeComplete && !isCoveredPostcode(normalised)) setHomeAnyway(district);
    setVisitType("home");
    setErrors({});
    movedRef.current = true;
    setStep("location");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // Enter in a field on an earlier step means "continue".
    if (step !== "consent") {
      // A postcode we don't visit goes down the video route, unless they asked to keep the home visit.
      if (step === "location" && steerToVideo) {
        chooseVideo();
        return;
      }
      if (!check(STEPS[step].fields)) return;
      markStarted(step);
      // The name and number are known from here, so an unfinished request can be rung back.
      if (step === "contact") {
        savePartial(step);
        trackGrowthEvent("visit_request_contact_saved", { source });
      }
      go(1);
      return;
    }
    setServerError("");
    // Whatever was typed under "Add more details" is checked here, where the form ends.
    if (!check(MORE_FIELDS)) {
      setMoreOpen(true);
      return;
    }
    if (!agreed.every(Boolean)) {
      setConsentError("Tick all three boxes to send your request.");
      trackGrowthEvent("visit_request_error", { source, fields: "consent:missing" });
      return;
    }
    setConsentError("");
    setState("sending");
    let status = 0;
    try {
      const res = await fetch("/api/visit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          gender,
          visitType,
          consent: true,
          partialId: partialId(),
          hp_ref: honeypot.current?.value ?? "",
          channel: currentVisitSource().channel,
        }),
      });
      status = res.status;
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Sorry, that didn't send. Please try again.");
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Storage blocked: nothing was kept.
      }
      trackGrowthEvent("visit_request_sent", { source, covered });
      track("visit_request_sent", { source, covered });
      setState("sent");
    } catch (error) {
      // 0 = the request never reached the server (offline, blocked, timed out).
      trackGrowthEvent("visit_request_failed", { source, status: status || 0 });
      setServerError(error instanceof Error ? error.message : "Sorry, that didn't send. Please try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    const first = values.name.trim().split(/\s+/)[0] ?? "";
    // The day and part of the day they asked for, if they asked for one.
    const asked = [dateLabel(values.preferredDate), optionLabel(DAY_PARTS, values.preferredTime).toLowerCase()]
      .filter(Boolean)
      .join(", ");
    return (
      <div className="visit-request-done" role="status" aria-live="polite" data-contact-source="request_visit_sent">
        <h2 ref={doneRef} tabIndex={-1}>
          Thanks{first ? `, ${first}` : ""}. We&rsquo;ll call you.
        </h2>
        <p>
          Shivaliba will ring you on <strong>{values.phone.trim()}</strong> from{" "}
          <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>, usually within a day,{" "}
          {asked ? (
            <>
              about <strong>{asked}</strong>
            </>
          ) : (
            "to agree a day and time"
          )}
          .
        </p>
        <p>
          Your time isn&rsquo;t booked until we&rsquo;ve confirmed it. Pay before or after your session, whichever suits you
          {video ? " (by secure link)" : " (online, or after in cash or by secure link)"}.
        </p>
        {video ? (
          <p>
            Video appointment: first {formatPounds(sessionPricePence("initial-assessment"))}, follow-ups{" "}
            {formatPounds(sessionPricePence("follow-up"))}.
          </p>
        ) : postcodeComplete && covered ? (
          <p>
            {`Home visit price for ${outwardCode(normalised)}. First visit ${formatPounds(sessionPricePence("initial-assessment", "home", normalised))}, follow-ups ${formatPounds(sessionPricePence("follow-up", "home", normalised))}.`}
          </p>
        ) : null}
        {!covered ? (
          <p className="muted">We&rsquo;ll talk about the options for {outwardCode(normalised)} when we call.</p>
        ) : null}
      </div>
    );
  }

  const error = (key: RequestField) =>
    errors[key] ? (
      <span className="field-error" id={`visit-${key}-error`}>
        {errors[key]}
      </span>
    ) : null;

  const input = (key: keyof Values & RequestField, label: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label htmlFor={`visit-${key}`}>
      <span>{label}</span>
      <input
        id={`visit-${key}`}
        value={values[key]}
        maxLength={120}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={errors[key] ? `visit-${key}-error` : undefined}
        {...props}
      />
      {error(key)}
    </label>
  );

  const tiles = (
    key: keyof Values,
    legend: string,
    options: readonly { id: string; label: string; hint?: string }[],
    layout = "",
  ) => (
    <fieldset>
      <legend>{legend}</legend>
      <div className={`request-tiles ${layout}`}>
        {options.map((option) => (
          <label key={option.id} className="request-tile">
            <input
              type="radio"
              name={key}
              checked={(chosen[key] ?? values[key]) === option.id}
              onChange={() => {
                markStarted(key);
                set(key, option.id);
              }}
            />
            <span>{option.label}</span>
            {option.hint ? <small>{option.hint}</small> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const consents = [
    <>
      I have read and agree to the <Link href="/terms">terms</Link> and{" "}
      <Link href="/cancellation-policy">cancellation policy</Link>.
    </>,
    <>
      I have read the <Link href="/privacy-policy">privacy policy</Link>, which explains how my information, including
      health information, is used to provide my care.
    </>,
    <>
      I ask for my appointment to take place within 14 days if that suits, and understand that once it has taken place
      I can&rsquo;t cancel it.
    </>,
  ];

  return (
    <form ref={formRef} className="visit-request-form" noValidate onSubmit={(e) => void submit(e)}>
      <div className="contact-form-honeypot" aria-hidden="true">
        <input ref={honeypot} name="hp_ref" type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" />
      </div>

      <div className="request-head">
        <span className="request-head-icon">
          <Icon size={20} aria-hidden="true" />
        </span>
        <h2 ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
        <span>
          Step {index + 1} of {steps.length}
        </span>
      </div>
      <div className="request-bar" aria-hidden="true">
        <i style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
      </div>
      <p className="visit-request-small">{question}</p>

      {step === "contact" ? (
        <>
          {input("name", "Full name", { autoComplete: "name", maxLength: 80 })}
          {input("phone", "Phone", { type: "tel", autoComplete: "tel", placeholder: "07123 456789", maxLength: 20 })}
          <p className="visit-request-small muted">
            We only use this to call you about your request. If you get stuck on the way, we may ring to help you finish.{" "}
            <Link href="/privacy-policy">Privacy</Link>
          </p>
          {video ? (
            <>
              <p className="visit-request-small muted">Video appointment, anywhere in the UK, so there is no address to give.</p>
              <button type="button" className="request-link" onClick={preferHome}>
                Prefer a home visit? Add your postcode
              </button>
            </>
          ) : null}
        </>
      ) : null}

      {step === "location" ? (
        <>
          {input("postcode", "Postcode", { autoComplete: "postal-code", autoCapitalize: "characters", placeholder: "G1 1AA", maxLength: 10 })}
          {postcodeComplete ? (
            covered ? (
              <span className="visit-coverage is-covered">
                {`We visit ${district}. First visit ${formatPounds(sessionPricePence("initial-assessment", "home", normalised))}, follow-ups ${formatPounds(sessionPricePence("follow-up", "home", normalised))}.`}
              </span>
            ) : steerToVideo ? (
              <div className="visit-video-offer" role="status">
                <strong>We don&rsquo;t visit {district} at home, but we can treat you by video.</strong>
                <p>
                  It&rsquo;s the same physiotherapist and the same plan, and it works anywhere in the UK. First appointment{" "}
                  {formatPounds(sessionPricePence("initial-assessment"))}, follow-ups {formatPounds(sessionPricePence("follow-up"))}.
                  Nothing to pay to ask.
                </p>
                <button type="button" className="request-link" onClick={() => setHomeAnyway(district)}>
                  I&rsquo;d still like to ask about a home visit
                </button>
              </div>
            ) : (
              <div className="visit-video-offer is-kept" role="status">
                <span>We&rsquo;ll talk about the options for {district} when we ring you.</span>
                <button type="button" className="request-link" onClick={chooseVideo}>
                  Switch to a video appointment
                </button>
              </div>
            )
          ) : null}
          {postcodeComplete && !covered ? null : (
            <button type="button" className="request-link" onClick={toVideo}>
              Prefer a video appointment? No postcode needed
            </button>
          )}
        </>
      ) : null}

      {step === "consent" ? (
        <>
          <details className="request-more" open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
            <summary>
              Add more details <span className="muted">(optional)</span>
            </summary>
            <div className="request-more-body">
              {tiles("concern", "What can we help you with? (optional)", VISIT_CONCERNS)}
              {input("preferredDate", "Preferred date (optional)", { type: "date", min: minDate })}
              {tiles("preferredTime", "Preferred time (optional)", DAY_PARTS, "request-tiles--three request-tiles--row")}
              {error("preferredTime")}
              {video ? null : (
                <>
                  {input("town", "Town / city (optional)", { autoComplete: "address-level2", maxLength: 60 })}
                  <label htmlFor="visit-address">
                    <span>
                      Address line <span className="muted">(optional)</span>
                    </span>
                    <input
                      id="visit-address"
                      autoComplete="address-line1"
                      placeholder="House number and street"
                      maxLength={120}
                      value={values.address}
                      onChange={(e) => set("address", e.target.value)}
                      aria-describedby="visit-address-hint"
                    />
                    <small className="muted" id="visit-address-hint">
                      Adding your first line of address helps us arrange your visit faster.
                    </small>
                  </label>
                </>
              )}
              {tiles("gender", "Gender (optional)", GENDERS, "request-tiles--three request-tiles--row")}
              {error("gender")}
              {input("dateOfBirth", "Date of birth (optional)", { type: "date", autoComplete: "bday" })}
              {input("email", "Email (optional)", { type: "email", autoComplete: "email" })}
              <div className="request-pair">
                <label htmlFor="visit-emergencyName">
                  <span>
                    Emergency contact name <span className="muted">(optional)</span>
                  </span>
                  <input
                    id="visit-emergencyName"
                    maxLength={80}
                    value={values.emergencyName}
                    onChange={(e) => set("emergencyName", e.target.value)}
                  />
                </label>
                {input(
                  "emergencyPhone",
                  <>
                    Emergency contact phone <span className="muted">(optional)</span>
                  </>,
                  { type: "tel", maxLength: 20 },
                )}
              </div>
              <label htmlFor="visit-note">
                <span>
                  Anything else? <span className="muted">(optional)</span>
                </span>
                <textarea
                  id="visit-note"
                  rows={3}
                  maxLength={VISIT_NOTE_MAX}
                  placeholder="Tell us more about your condition or access needs"
                  value={values.note}
                  onChange={(e) => set("note", e.target.value)}
                />
                {error("note")}
              </label>
            </div>
          </details>
          {consents.map((text, i) => (
            <label key={i} className="request-check">
              <input
                type="checkbox"
                checked={agreed[i]}
                onChange={(e) => setAgreed(agreed.map((v, j) => (j === i ? e.target.checked : v)))}
              />
              <span>{text}</span>
            </label>
          ))}
          {consentError ? <span className="field-error">{consentError}</span> : null}
        </>
      ) : null}

      {serverError ? (
        <p className="field-error" role="alert">
          {serverError}
        </p>
      ) : null}

      <div className="request-actions">
        <button className="button primary" type="submit" disabled={state === "sending"} aria-busy={state === "sending"}>
          {step === "consent"
            ? state === "sending"
              ? "Sending…"
              : "Ask us to ring me"
            : step === "location" && steerToVideo
              ? "Continue with a video appointment"
              : "Continue"}
        </button>
        {index > 0 ? (
          <button className="request-back" type="button" onClick={() => go(-1)}>
            ← Back
          </button>
        ) : null}
      </div>
      <p className="visit-request-small muted">
        No payment now. Rather talk? Call <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>.
      </p>
    </form>
  );
}
