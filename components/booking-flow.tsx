"use client";

import { NoSnippet } from "@/components/no-snippet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";

import { auth } from "@/lib/firebase";
import { track } from "@/lib/analytics";
import { postcodeDistrict, useAbandonTracking } from "@/lib/abandon-tracking";
import { trackGrowthEvent } from "@/lib/growth-tracking";
import { founder } from "@/lib/site-data";
import { allBookServices, bookServiceFor, includedFor, isBookServiceId, isOnSale, serviceLabelFor, type FocusArea } from "@/lib/cal-services";
import type { BookServiceId } from "@/lib/site-data";
import { getDependents, type Dependent } from "@/lib/dependents";
import { accountUserOrNull } from "@/lib/guest-booking";
import { DEFAULT_VISIT_TYPE, normalisePostcode, validateHomeVisit, type VisitType } from "@/lib/home-visit";
import { isCoveredPostcode, outOfAreaMessage } from "@/lib/home-visit-area";
import { formatPounds, sessionPricePence } from "@/lib/home-visit-pricing";
import { usePerson } from "@/components/person-provider";
import { BookingStepService } from "@/components/booking-step-service";
import { addAddress, getAddresses, getUsualAddressId, type SavedAddress } from "@/lib/patient-addresses";
import { BookingStepTime } from "@/components/booking-step-time";
import { BookingStepDone } from "@/components/booking-step-done";
import { BookingResumeCard, discardDraft } from "@/components/booking-draft-ui";
import { clearBookingDraft, loadBookingDraft, saveBookingDraft, type BookingDraft } from "@/lib/booking-draft";
import { prefetchBodyModel } from "@/lib/body-model-loader";

export type BookingConfirmation = {
  uid: string;
  start: string;
  serviceId: BookServiceId;
  name: string;
  /** Video unless set; a home visit has no video link to join. */
  visitType?: VisitType;
  /** Home visits only: sets the price shown on the confirmation. Never stored or logged. */
  homePostcode?: string;
  /** Reserved without payment (Google Calendar route). */
  payAfter?: boolean;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

type BookingContext = {
  source: string;
  exercise: string;
  bodyPart: string;
};

function focusAreaFromBodyPart(value: string): FocusArea | null {
  const body = value.toLowerCase();
  if (/(back|neck|spine|lumbar|thoracic|sciatic)/.test(body)) return "Back & neck";
  if (/(shoulder|arm|elbow|wrist|hand)/.test(body)) return "Shoulder";
  if (/(surgery|post.?op|operation|acl|replacement)/.test(body)) return "Post-surgery";
  if (/(sport|running|hamstring|groin|ankle|knee|hip|calf|tendon)/.test(body)) return "Sports injury";
  if (/(neuro|balance|gait|stroke|parkinson)/.test(body)) return "Neuro";
  if (/(child|paediatric|pediatric)/.test(body)) return "Paediatric";
  return null;
}

/** "Thu 16 Jul 2026 · 10:00 · GMT (UK)" — the rail chip from the spec. */
export function formatSlotChip(iso: string) {
  const d = new Date(iso);
  // en-GB emits "Thu, 20 Aug 2026"; the spec's chip has no comma.
  const date = d
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Europe/London"
    })
    .replace(",", "");
  const time = d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London"
  });
  // GMT in winter, BST in summer — derive it instead of hardcoding "GMT".
  const tzName =
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      timeZoneName: "short"
    })
      .formatToParts(d)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  return `${date} · ${time} · ${tzName} (UK)`;
}

export function BookingFlow({ google = false }: { google?: boolean }) {
  const services = useMemo(() => allBookServices(), []);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [serviceId, setServiceId] = useState<BookServiceId>("initial-assessment");
  // No pain-area chips at booking: the assessment body chart collects that.
  // Only an exercise link (?body_part / ?exercise) pre-fills an area.
  const [focusAreas, setFocusAreas] = useState<FocusArea[]>([]);
  // Video (UK-wide) or a home visit in a covered postcode district — same
  // calendar; a home visit has its own whole price (lib/home-visit-pricing).
  // The address is personal data: it stays in component state and the
  // checkout POST body only (never analytics, logs or the URL).
  const [visitType, setVisitType] = useState<VisitType>(DEFAULT_VISIT_TYPE);
  const [homeAddressLine, setHomeAddressLine] = useState("");
  const [homePostcode, setHomePostcode] = useState("");
  const [visitError, setVisitError] = useState<string | null>(null);
  // Address book (signed-in, non-anonymous patients only). "different" = type a new one.
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [addressChoice, setAddressChoice] = useState<string | null>(null);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const addressesLoadedFor = useRef<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [bookingContext, setBookingContext] = useState<BookingContext | null>(null);
  // A saved, unfinished booking from an earlier visit (lib/booking-draft.ts).
  // savedDraft = offered or loaded; draftResumed = loaded into the flow.
  const [savedDraft, setSavedDraft] = useState<BookingDraft | null>(null);
  const [draftResumed, setDraftResumed] = useState(false);

  // undefined = auth still resolving, null = guest, User = signed in
  const [user, setUser] = useState<User | null | undefined>(undefined);

  // Who the booking is for: null = the account holder ("self"), else a
  // dependent id. Seeded from the shared PersonProvider context (so booking
  // continues for whoever was active on /patient/recovery or the dashboard)
  // and threaded down so both the step-2 picker and the rail can reflect it.
  const personCtx = usePerson();
  const [dependents, setDependents] = useState<Dependent[]>([]);
  const [bookingForId, setBookingForId] = useState<string | null>(null);
  const [bookingForName, setBookingForName] = useState("");

  const handleBookingForChange = useCallback((id: string | null, name: string) => {
    setBookingForId(id);
    setBookingForName(name);
  }, []);

  // Focus the new step panel's title on every step transition so keyboard/
  // screen-reader users aren't left on the (now-unmounted) triggering button.
  const panelTitleRef = useRef<HTMLHeadingElement>(null);
  const isInitialMount = useRef(true);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    panelTitleRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (!auth) {
      setUser(null);
      return;
    }
    // A guest-checkout (anonymous) session is not an account: treat it as
    // signed out so a returning guest sees the normal name/email form, not
    // "Booking as". booking-step-time reuses the session itself if it fits.
    return onAuthStateChanged(auth, (u) => setUser(accountUserOrNull(u)));
  }, []);

  // Only already-signed-in users get the "Booking for" picker (guests who
  // sign up/in mid-flow stay booking for themselves — see booking-step-time).
  // Seed the initial target from the shared person context once, falling
  // back to self if it points at a dependent that isn't (or is no longer)
  // one of this account's.
  useEffect(() => {
    if (!user) {
      setDependents([]);
      return;
    }
    let cancelled = false;
    getDependents(user.uid).then((deps) => {
      if (cancelled) return;
      setDependents(deps);
      const ctxId = personCtx?.personId;
      if (ctxId && ctxId !== user.uid && deps.some((d) => d.id === ctxId)) {
        setBookingForId(ctxId);
        setBookingForName(personCtx?.personName || deps.find((d) => d.id === ctxId)?.name || "");
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once per signed-in uid; personCtx is only read at that moment so later context changes elsewhere don't yank the target mid-flow
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("service");
    const params = new URLSearchParams(window.location.search);
    if (isBookServiceId(raw) && isOnSale(raw)) {
      setServiceId(raw);
      setSelectedSlot(null);
    }
    // ?visit=home preselects a home visit (linked from the home-visit copy).
    if (params.get("visit") === "home") setVisitType("home");
    const draft = loadBookingDraft();
    if (draft) {
      setSavedDraft(draft);
      // ?resume=1 comes from the header badge / return banner: load it straight away.
      if (params.get("resume") === "1") applyDraft(draft);
    }
    const exercise = params.get("exercise")?.trim() ?? "";
    const bodyPart = params.get("body_part")?.trim() ?? "";
    const source = params.get("source")?.trim() ?? "";
    if (exercise || bodyPart || source === "saved-exercise-plan") {
      setBookingContext({ exercise, bodyPart, source });
      const mappedFocus = focusAreaFromBodyPart(bodyPart || exercise);
      if (mappedFocus) setFocusAreas([mappedFocus]);
      trackGrowthEvent("booking_focus_selected", {
        source: source || "exercise_context",
        focus_area: mappedFocus ?? bodyPart ?? exercise,
        exercise_slug: exercise || undefined,
        body_part: bodyPart || undefined,
      });
    }
  }, []);

  // Warm the 3D body chart once the patient reaches the time step: the
  // assessment that shows it follows straight after. Skipped on step 1 so
  // visitors who leave early (and crawlers) don't download the model.
  useEffect(() => {
    if (step === 2) prefetchBodyModel();
  }, [step]);

  const service = useMemo(() => bookServiceFor(serviceId), [serviceId]);

  // Home visits restart on step 1: the address is never stored, so it must
  // be confirmed again before times can be picked.
  function applyDraft(draft: BookingDraft) {
    setServiceId(draft.serviceId);
    setFocusAreas(draft.focusAreas);
    setVisitType(draft.visitType);
    setSelectedSlot(draft.slot);
    setStep(draft.visitType === "home" ? 1 : 2);
    setDraftResumed(true);
    trackGrowthEvent("booking_resumed", { service_id: draft.serviceId, visit_type: draft.visitType, has_slot: Boolean(draft.slot) });
  }

  const handleRemoveDraft = useCallback(() => {
    discardDraft("book_page");
    setSavedDraft(null);
    if (draftResumed) {
      setDraftResumed(false);
      setServiceId("initial-assessment");
      setFocusAreas([]);
      setVisitType(DEFAULT_VISIT_TYPE);
      setSelectedSlot(null);
      setStep(1);
    }
  }, [draftResumed]);

  // Keep the draft current once step 1 is done (choices only, no personal data).
  useEffect(() => {
    if (step !== 2) return;
    saveBookingDraft({ serviceId, focusAreas, visitType, slot: selectedSlot });
  }, [step, serviceId, focusAreas, visitType, selectedSlot]);

  // Slots are per-event-type, so a service change invalidates the chosen slot.
  const handleServiceChange = useCallback((next: BookServiceId) => {
    trackGrowthEvent("booking_service_selected", { service_id: next });
    setServiceId(next);
    setSelectedSlot(null);
  }, []);

  // visit_type is recorded on step completion and checkout_started (never the address).
  // Home and video book different Cal.com events, so a real change of visit
  // type invalidates the chosen slot (re-clicking the selected card does not).
  const handleVisitTypeChange = useCallback(
    (next: VisitType) => {
      if (next !== visitType) setSelectedSlot(null);
      setVisitType(next);
      setVisitError(null);
    },
    [visitType]
  );

  // A new postcode makes any earlier home-visit error stale.
  const handleHomePostcodeChange = useCallback((value: string) => {
    setHomePostcode(value);
    setVisitError(null);
  }, []);

  // Load the address book once per signed-in uid, the first time a home visit is chosen.
  // The usual address is read for whoever the booking is for at that moment;
  // a later person change on step 2 does not change the chosen address.
  useEffect(() => {
    if (!user || user.isAnonymous || visitType !== "home") return;
    if (addressesLoadedFor.current === user.uid) return;
    let cancelled = false;
    Promise.all([getAddresses(user.uid), getUsualAddressId(user.uid, bookingForId).catch(() => null)])
      .then(([list, usualId]) => {
        if (cancelled) return;
        addressesLoadedFor.current = user.uid;
        setSavedAddresses(list);
        const usual = usualId ? list.find((a) => a.id === usualId) : undefined;
        if (usual) {
          setAddressChoice(usual.id);
          setHomeAddressLine(usual.line);
          setHomePostcode(usual.postcode);
        } else {
          // No usual address: start on the normal postcode flow, never a dead end.
          setAddressChoice("different");
        }
      })
      .catch(() => {
        // No address book: the normal postcode/lookup flow still works.
      });
    return () => {
      cancelled = true;
    };
  }, [user, visitType, bookingForId]);

  const handleAddressChoice = useCallback(
    (choice: string) => {
      setAddressChoice(choice);
      setVisitError(null);
      const saved = savedAddresses.find((a) => a.id === choice);
      if (saved) {
        setHomeAddressLine(saved.line);
        setHomePostcode(saved.postcode);
      } else {
        setHomeAddressLine("");
        setHomePostcode("");
      }
    },
    [savedAddresses]
  );

  const handleHomeAddressLineChange = useCallback((value: string) => {
    setHomeAddressLine(value);
    // A Continue pressed before the line arrived (e.g. mid-lookup) left an error: drop it.
    if (value.trim()) setVisitError(null);
  }, []);

  const handleServiceContinue = useCallback(() => {
    if (visitType === "home") {
      const home = validateHomeVisit(homeAddressLine, homePostcode);
      if (!home.ok) {
        setVisitError(home.error);
        return;
      }
      if (!isCoveredPostcode(home.postcode)) {
        setVisitError(outOfAreaMessage(home.postcode));
        return;
      }
      setHomeAddressLine(home.addressLine);
      setHomePostcode(home.postcode);
      const typingNew = savedAddresses.length === 0 || addressChoice === "different";
      if (user && !user.isAnonymous && typingNew && saveNewAddress) {
        const line = home.addressLine.toLowerCase();
        const pc = normalisePostcode(home.postcode);
        const already = savedAddresses.some(
          (a) => normalisePostcode(a.postcode) === pc && a.line.trim().toLowerCase() === line
        );
        if (!already) {
          // Fire and forget: a failed save must never block booking.
          addAddress(user.uid, { line: home.addressLine, postcode: home.postcode })
            .then((id) => {
              setSavedAddresses((prev) => [
                ...prev,
                { id, ownerUid: user.uid, label: "", line: home.addressLine, postcode: home.postcode },
              ]);
              // Back to step 1 then shows the new address selected, Continue available -
              // unless the patient already picked another saved address meanwhile.
              setAddressChoice((prev) => (prev === "different" || prev === null ? id : prev));
            })
            .catch(() => {});
        }
      }
    }
    setVisitError(null);
    trackGrowthEvent("booking_step_completed", {
      step: "service",
      service_id: serviceId,
      focus_areas: focusAreas.length,
      visit_type: visitType,
    });
    if (!draftResumed) {
      trackGrowthEvent("booking_draft_saved", { service_id: serviceId, visit_type: visitType });
      // Starting a fresh booking replaces any older one offered above the flow.
      setSavedDraft(null);
    }
    track("booking_step_service_done", { service_id: serviceId, focus_areas: focusAreas.length, visit_type: visitType });
    setStep(2);
  }, [visitType, homeAddressLine, homePostcode, serviceId, focusAreas.length, user, savedAddresses, addressChoice, saveNewAddress, draftResumed]);

  const handleConfirmed = useCallback(
    (next: BookingConfirmation) => {
      trackGrowthEvent("booking_confirmed", { service_id: serviceId, for_dependent: Boolean(bookingForId) });
      track("booking_confirmed", { service_id: serviceId, for_dependent: Boolean(bookingForId) });
      clearBookingDraft();
      setConfirmation(next);
      setStep(3);
    },
    [serviceId, bookingForId]
  );

  // Where an unfinished booking was left. Only once they have gone past
  // choosing a service or typed a postcode, and never after it is confirmed.
  // The step name, service, visit type and postcode's first half only: no
  // address, name or answers. (Someone sent on to Stripe also leaves the page;
  // read these alongside checkout_started.)
  useAbandonTracking("booking_abandoned", !confirmation && (step === 2 || homePostcode.trim() !== ""), () => {
    const pc = normalisePostcode(homePostcode.trim());
    return {
      step: step === 2 ? "time_and_details" : "service",
      service_id: serviceId,
      visit_type: visitType,
      has_slot: Boolean(selectedSlot),
      postcode_district: visitType === "home" ? postcodeDistrict(pc) : "",
      covered: visitType === "home" && postcodeDistrict(pc) ? isCoveredPostcode(pc) : null,
    };
  });

  if (step === 3 && confirmation) {
    return (
      <>
        <p className="sr-only" role="status" aria-live="polite">
          Step 3 of 3: booking confirmed.
        </p>
        <BookingStepDone confirmation={confirmation} titleRef={panelTitleRef} />
      </>
    );
  }

  const included = includedFor(serviceId, visitType);
  const railChecklist = step === 2 ? included.slice(0, 3) : included;
  const stepAnnouncement =
    step === 1 ? "Step 1 of 3: book your appointment." : "Step 2 of 3: time and your details.";

  const resumeCard = savedDraft ? (
    <BookingResumeCard
      // Once loaded, reflect the live choices (e.g. a slot cleared as taken).
      draft={draftResumed ? { ...savedDraft, serviceId, visitType, slot: selectedSlot } : savedDraft}
      resumed={draftResumed}
      onContinue={() => applyDraft(savedDraft)}
      onRemove={handleRemoveDraft}
    />
  ) : null;

  return (
    <>
    {resumeCard}
    <div className="book-flow">
      <p className="sr-only" role="status" aria-live="polite">
        {stepAnnouncement}
      </p>
      <aside className="book-rail">
        <div className="book-rail-brand">
          <span className="book-rail-mark" aria-hidden="true">
            P
          </span>
          <span className="book-rail-wordmark">PhysioOnClick</span>
        </div>

        <p className="book-rail-eyebrow">Your booking</p>
        <h2 className="book-rail-title">{serviceLabelFor(serviceId, visitType)}</h2>
        <p className="book-rail-summary">{service.description}</p>

        {bookingForId ? (
          <p className="book-rail-slotchip" style={{ marginTop: 12 }}>
            Booking for {bookingForName || "someone else"}
          </p>
        ) : null}

        <div className="book-rail-divider" />

        <p className="book-rail-eyebrow">What&rsquo;s included</p>
        <ul className="book-rail-list">
          {railChecklist.map((item) => (
            <li className="book-rail-list-item" key={item}>
              <span className="book-rail-check" aria-hidden="true">
                ✓
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {selectedSlot ? (
          <>
            <p className="book-rail-slotchip" style={{ marginTop: 16 }}>
              {formatSlotChip(selectedSlot)}
            </p>
            <div className="book-rail-physio">
              <span className="book-rail-avatar" aria-hidden="true">
                {initials(founder.name)}
              </span>
              <span>
                <span className="book-rail-physio-name">{founder.name}</span>
                <br />
                <span className="book-rail-physio-cred">{founder.credentials[0]}</span>
              </span>
            </div>
          </>
        ) : null}

        <div className="book-rail-spacer" />
        <div className="book-rail-divider" />

        {/* The rail title already says "(home visit)", so the total is the whole
            home price as soon as home is chosen; an uncovered postcode can't
            reach checkout. */}
        <div className="book-rail-total">
          <span className="book-rail-total-label">Total</span>
          <span className="book-rail-total-price"><NoSnippet>
            {visitType === "home" && !isCoveredPostcode(homePostcode) ? "from " : ""}
            {formatPounds(sessionPricePence(serviceId, visitType, homePostcode))}
          </NoSnippet></span>
        </div>
        <p className="book-rail-reassure">Free to reschedule up to 24 hours before your session.</p>
        <Link href="/how-online-physiotherapy-works" className="book-rail-reassure" style={{ textDecoration: "underline" }}>
          What happens after I reserve?
        </Link>
      </aside>

      {step === 1 ? (
        <BookingStepService
          services={services}
          serviceId={serviceId}
          bookingContext={bookingContext}
          onServiceChange={handleServiceChange}
          visitType={visitType}
          homeAddressLine={homeAddressLine}
          homePostcode={homePostcode}
          visitError={visitError}
          onVisitTypeChange={handleVisitTypeChange}
          onHomeAddressLineChange={handleHomeAddressLineChange}
          onHomePostcodeChange={handleHomePostcodeChange}
          onSwitchToVideo={() => handleVisitTypeChange("video")}
          onContinue={handleServiceContinue}
          addressBook={
            user && !user.isAnonymous
              ? {
                  addresses: savedAddresses,
                  choice: addressChoice,
                  onChoose: handleAddressChoice,
                  saveNew: saveNewAddress,
                  onSaveNewChange: setSaveNewAddress,
                }
              : null
          }
          titleRef={panelTitleRef}
        />
      ) : (
        <BookingStepTime
          google={google}
          service={service}
          focusAreas={focusAreas}
          visit={
            visitType === "home"
              ? { visitType: "home", homeAddressLine, homePostcode }
              : { visitType: "video" }
          }
          user={user}
          selectedSlot={selectedSlot}
          onSelectSlot={(iso) => {
            setSelectedSlot(iso);
            if (iso) {
              trackGrowthEvent("booking_slot_selected", {
                service_id: service.id,
                slot_date: iso.slice(0, 10),
              });
            }
          }}
          onBack={() => setStep(1)}
          onConfirmed={handleConfirmed}
          titleRef={panelTitleRef}
          dependents={dependents}
          bookingForId={bookingForId}
          bookingForName={bookingForName}
          onBookingForChange={handleBookingForChange}
        />
      )}
    </div>
    </>
  );
}
