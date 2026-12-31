"use client";
import Link from "next/link";
import { Onboarding } from "./onboarding";
import {
  application,
  approved,
  ownerAccess,
  trainee,
  type Application,
} from "./model";

import { useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Users,
  ReceiptText,
  LayoutDashboard,
  ClipboardCheck,
  Stethoscope,
  UserRound,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Plus,
  RotateCcw,
  X,
  Check,
  Search,
} from "lucide-react";
import {
  sample,
  ukDay,
  openForBilling,
  reminders,
  shift,
  monday,
  assignSop,
  procedures,
  eligible,
  submit,
  type Practice,
  type Procedure,
  type Visit,
  type Invoice,
} from "./model";
import "./workspace.css";

const date = (d: string) =>
  new Date(d + "T12:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const money = (p: number) => "£" + (p / 100).toFixed(2);
const total = (lines: Visit[]) => money(lines.reduce((s, v) => s + v.rate, 0));
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join("");
const uid = () => crypto.randomUUID();
const pages = {
  Overview: LayoutDashboard,
  Patients: Users,
  Schedule: CalendarDays,
  "SOP library": ClipboardCheck,
  Invoices: ReceiptText,
  Clinicians: Stethoscope,
  "My profile": UserRound,
};
type Page = keyof typeof pages;
const fields = ["Subjective", "Objective", "Assessment", "Plan"];

const exampleSunday = "2026-12-27";
function billingExample() {
  const db = sample(exampleSunday);
  return submit(db, "a", shift(monday(exampleSunday), -7), exampleSunday);
}
export default function Workspace() {
  const signing =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("signing");
  const preview =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("billing");
  const key = preview
    ? "poc-billing-preview-1"
    : signing
      ? "poc-contract-preview-1"
      : "poc-team-demo-2";
  const [data, setData] = useState<Practice>();
  const [today, setToday] = useState("");
  const [role, setRole] = useState("admin");
  const [page, setPage] = useState<Page>("Overview");
  const [record, setRecord] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState("");
  const [day, setDay] = useState("");
  const [week, setWeek] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const now = preview ? exampleSunday : ukDay();
    setToday(now);
    setDay(now);
    setWeek(preview ? monday(now) : shift(monday(now), -7));
    if (preview) {
      setPage("Invoices");
      setRole("a");
    }
    const raw = sessionStorage.getItem(key);
    const initial: Practice = preview
      ? billingExample()
      : raw
        ? JSON.parse(raw)
        : sample(now);
    // The onboarding journey is only shown in the signing preview; the demo
    // itself has one clinician, the practice owner.
    if (signing && !initial.doctors.some((d) => d.id === trainee.id))
      initial.doctors.push(trainee);
    if (signing) setRole(trainee.id);
    setData(initial);
    if (preview) return;
    if (!raw) sessionStorage.setItem(key, JSON.stringify(initial));
    const refresh = () => setToday(ukDay());
    const timer = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [key, signing, preview]);
  if (!data) return <p>Opening demo…</p>;
  const db = data;
  const admin = role === "admin";
  const doctor = (id: string) => db.doctors.find((d) => d.id === id)!;
  const locked = !admin && !approved(doctor(role));
  const available = db.doctors.filter(approved);
  const reviewDoctor =
    admin && page === "Clinicians" && record ? doctor(record) : undefined;
  const profile = !admin && page === "My profile";
  const applicant =
    locked || (profile && doctor(role).application)
      ? doctor(role)
      : reviewDoctor;
  function setApplication(a: Application) {
    save({
      doctors: db.doctors.map((d) =>
        d.id === applicant?.id ? { ...d, application: a } : d,
      ),
    });
  }
  const patients = db.patients.filter((p) => admin || p.owner === role);
  const patient = patients.find((p) => p.id === record);
  const visits = db.visits
    .filter(
      (v) =>
        patients.some((p) => p.id === v.patient) && (admin || v.owner === role),
    )
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  const scheduled = visits.filter(
    (v) => v.day === (page === "Schedule" ? day : today),
  );
  const invoices = db.invoices.filter((i) => admin || i.owner === role);
  const lines = eligible(db, role, week);
  const unlocked = openForBilling(week, today);
  const due = reminders(db, role, today);
  const active = patients.filter((p) => p.active);
  const pending = active.filter((p) =>
    p.tasks.some((t) => t.done.includes(false)),
  );
  const waiting = invoices.filter((i) => i.status === "Submitted");
  const overview = page === "Overview";
  const heading =
    patient?.name ||
    (overview
      ? admin
        ? "Practice overview"
        : "Hello, " + doctor(role).name.split(" ")[0]
      : page);
  function go(next: Page, id = "") {
    setPage(next);
    setRecord(id);
    setQuery("");
    setModal("");
    setNotice("");
    setError("");
  }
  function save(patch: Partial<Practice>, message = "") {
    const next = { ...db, ...patch };
    if (!preview) sessionStorage.setItem(key, JSON.stringify(next));
    setData(next);
    setNotice(message);
    setModal("");
    setError("");
  }
  function update(p: Practice["patients"][number], message = "") {
    save(
      { patients: db.patients.map((x) => (x.id === p.id ? p : x)) },
      message,
    );
  }
  function review(i: Invoice, status: Invoice["status"]) {
    const reason =
      status === "Returned"
        ? window.prompt("What should the clinician review?")?.trim()
        : "";
    if (status === "Returned" && !reason) return;
    save(
      {
        invoices: db.invoices.map((x) =>
          x.id === i.id ? { ...x, status, reason } : x,
        ),
      },
      i.id + " · " + status,
    );
  }
  function form(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (s: string) => String(f.get(s) ?? "").trim();
    const name = val("name"),
      focus = val("focus"),
      owner = admin ? val("owner") : role;
    if (modal === "Add clinician" && admin) {
      save(
        {
          doctors: [
            ...db.doctors,
            {
              id: uid(),
              application: application(),
              name,
              specialty: focus,
              rate: Math.round(Number(val("rate")) * 100),
            },
          ],
        },
        name + " added to demo accounts",
      );
    } else if (modal === "Add patient") {
      const id = "PT-" + (301 + db.patients.length);
      go("Patients", id);
      save(
        {
          patients: [
            ...db.patients,
            { id, name, focus, owner, active: true, tasks: [], notes: [] },
          ],
        },
        "Patient assigned to " + doctor(owner).name,
      );
    } else if (modal === "Book visit") {
      const p = active.find((x) => x.id === val("patient"))!;
      const d = val("day"),
        time = val("time");
      if (
        db.visits.some(
          (v) => v.day === d && v.time === time && v.owner === p.owner,
        )
      )
        return setError("That time is already booked.");
      setDay(d);
      go("Schedule");
      save(
        {
          visits: [
            ...db.visits,
            {
              id: uid(),
              owner: p.owner,
              patient: p.id,
              rate: doctor(p.owner).rate,
              day: d,
              time,
              completed: false,
            },
          ],
        },
        "Visit booked in demo",
      );
    } else if (patient && modal === "SOAP note") {
      update(
        {
          ...patient,
          notes: [
            {
              date: today,
              author: role,
              text: fields.map((k) => k + " — " + val(k)).join("\n"),
            },
            ...patient.notes,
          ],
        },
        "Note added",
      );
    }
  }
  const add = (label: string) => (
    <button
      className="primary"
      onClick={() => {
        setError("");
        setModal(label);
      }}
    >
      <Plus size={17} />
      {label}
    </button>
  );
  const avatar = (name: string) => (
    <span className="avatar">{initials(name)}</span>
  );
  const open = (id: string) => go("Patients", id);
  const agenda = (
    <article>
      <header>
        <h2>{overview ? "Today’s visits" : date(day)}</h2>
        {overview ? (
          <button
            onClick={() => {
              setDay(today);
              go("Schedule");
            }}
          >
            Schedule <ArrowRight />
          </button>
        ) : (
          <input
            aria-label="Schedule date"
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value || today)}
          />
        )}
      </header>
      {!scheduled.length && <p>No visits scheduled.</p>}
      {scheduled.map((v) => {
        const p = patients.find((x) => x.id === v.patient)!;
        return (
          <div className="line" key={v.id}>
            <time>{v.time}</time>
            <button className="person" onClick={() => open(p.id)}>
              {avatar(p.name)}
              <span>
                {p.name}
                <small>{admin ? doctor(v.owner).name : p.focus}</small>
              </span>
            </button>
            {v.completed ? (
              <em>Completed</em>
            ) : v.day > today || admin ? (
              <em className="blue">Booked</em>
            ) : (
              <button
                className="outline"
                onClick={() =>
                  save(
                    {
                      visits: db.visits.map((x) =>
                        x.id === v.id ? { ...x, completed: true } : x,
                      ),
                    },
                    "Visit added to the invoice for " + date(monday(v.day)),
                  )
                }
              >
                Complete
              </button>
            )}
            <button aria-label={"Open " + p.name} onClick={() => open(p.id)}>
              <ChevronRight />
            </button>
          </div>
        );
      })}
    </article>
  );
  const billing = (
    <article className="bill">
      <header>
        <h2>{admin ? "Invoice review" : "Weekly invoice"}</h2>
        <ReceiptText />
      </header>
      {admin ? (
        <>
          <strong>{waiting.length} pending</strong>
          <p>{total(waiting.flatMap((i) => i.lines))} awaiting review</p>
        </>
      ) : (
        <>
          <header>
            <button
              aria-label="Previous week"
              onClick={() => setWeek(shift(week, -7))}
            >
              <ChevronLeft />
            </button>
            {date(week)} – {date(shift(week, 6))}
            <button
              aria-label="Next week"
              disabled={week >= monday(today)}
              onClick={() => setWeek(shift(week, 7))}
            >
              <ChevronRight />
            </button>
          </header>
          <strong>{total(lines)}</strong>
          <p>
            {lines.length} completed {lines.length === 1 ? "visit" : "visits"}{" "}
            {unlocked ? "ready to bill" : "in this draft"}
          </p>
          {!unlocked && (
            <p>
              Submission opens Monday {date(shift(week, 7))} at midnight UK
              time.
            </p>
          )}
        </>
      )}
      {overview ? (
        <button className="primary" onClick={() => go("Invoices")}>
          Review invoices <ArrowRight />
        </button>
      ) : (
        <>
          {lines.map((v) => (
            <div className="line" key={v.id}>
              {date(v.day)} · {v.time} · {v.patient}
              <b>{money(v.rate)}</b>
            </div>
          ))}
          <button
            className="primary"
            disabled={!lines.length || !unlocked}
            onClick={() =>
              save(
                submit(db, role, week, today),
                "Submitted to PhysioOnClick · Demo admin inbox",
              )
            }
          >
            {unlocked ? "Submit to PhysioOnClick" : "Locked until Monday"}
          </button>
        </>
      )}
    </article>
  );
  return (
    <div className="clinic">
      <aside>
        <Link href="/" className="logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width="35" height="35" />
          PhysioOnClick
        </Link>
        <small>{admin ? "Practice admin" : "Clinician workspace"}</small>
        <nav>
          {locked ? (
            <button
              aria-current="page"
              onClick={() => document.getElementById("onboarding-top")?.focus()}
            >
              <ClipboardCheck />
              Onboarding
            </button>
          ) : (
            (Object.keys(pages) as Page[])
              .filter((k) => (admin ? k !== "My profile" : k !== "Clinicians"))
              .map((k) => {
                const Icon = pages[k];
                return (
                  <button
                    key={k}
                    aria-current={page === k ? "page" : undefined}
                    onClick={() => go(k)}
                  >
                    <Icon />
                    {k}
                  </button>
                );
              })
          )}
        </nav>
        <Link href="/">
          Public website <ArrowUpRight />
        </Link>
        <button
          onClick={() => {
            if (confirm("Reset all sample changes in this tab?")) {
              setRole(signing ? trainee.id : "admin");
              go("Overview");
              setWeek(shift(monday(today), -7));
              setDay(today);
              if (preview) {
                setToday(exampleSunday);
                setDay(exampleSunday);
                setWeek(monday(exampleSunday));
                go("Invoices");
                save(billingExample());
              } else save(sample(today));
            }
          }}
        >
          <RotateCcw />
          Reset demo
        </button>
      </aside>
      <div className="desk">
        <div className="toolbar">
          <span>
            <em className="blue">Demo</em> Fictional data only ·{" "}
            {preview ? "Reload to restart" : "Saved in this tab"}
          </span>
          <label>
            View as{" "}
            <select
              aria-label="View as"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                go("Overview");
                setDay(today);
                setWeek(shift(monday(today), -7));
              }}
            >
              <option value="admin">
                {db.doctors.find((d) => d.role === "owner")?.name ?? "Practice"}{" "}
                · Practice owner (full access)
              </option>
              {db.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {d.role === "owner" ? " · Clinician view" : ""}
                  {!approved(d) ? " · Onboarding" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        <section>
          {applicant ? (
            <>
              {admin && (
                <button onClick={() => go("Clinicians")}>
                  <ChevronLeft />
                  Clinicians
                </button>
              )}
              <header>
                <h1 id="onboarding-top" tabIndex={-1}>
                  {admin
                    ? "Review application"
                    : profile
                      ? "My profile"
                      : "Therapist onboarding"}
                </h1>
              </header>
              <Onboarding
                key={applicant.id + role}
                doctor={applicant}
                admin={admin}
                change={setApplication}
              />
            </>
          ) : (
            <>
              <header>
                <div>
                  {patient ? (
                    <button onClick={() => go("Patients")}>
                      <ChevronLeft />
                      Patients
                    </button>
                  ) : (
                    <small>
                      {new Date(today + "T12:00Z").toLocaleDateString("en-GB", {
                        weekday: "long",
                      })}
                      , {date(today)}
                    </small>
                  )}
                  <h1>{heading}</h1>
                </div>
                {patient
                  ? patient.active && add("Book visit")
                  : overview || page === "Patients"
                    ? add("Add patient")
                    : page === "Clinicians"
                      ? add("Add clinician")
                      : page === "Schedule" &&
                        !!active.length &&
                        add("Book visit")}
              </header>
              {preview && (
                <article className="weekDemo">
                  <header>
                    <div>
                      <b>
                        Demo clock ·{" "}
                        {today === exampleSunday
                          ? "Sunday 23:59"
                          : "Monday 00:00"}{" "}
                        UK
                      </b>
                      <small>
                        Two visits at £35 each · Fictional billing week
                      </small>
                    </div>
                    {today === exampleSunday ? (
                      <button
                        className="primary"
                        onClick={() => {
                          setToday(shift(exampleSunday, 1));
                          setNotice("");
                        }}
                      >
                        Advance to Monday <ArrowRight />
                      </button>
                    ) : (
                      <button onClick={() => window.location.reload()}>
                        Replay Sunday
                      </button>
                    )}
                  </header>
                </article>
              )}
              {!admin && due.length > 0 && (
                <div
                  role="region"
                  aria-label="Invoice reminders"
                  aria-live="polite"
                >
                  {due.map((item) => (
                    <article key={item.week} className="invoiceReminder">
                      <header>
                        <div>
                          <b>Weekly invoice reminder · {total(item.lines)}</b>
                          <small>
                            {date(item.week)} – {date(shift(item.week, 6))} ·{" "}
                            {item.lines.length} completed{" "}
                            {item.lines.length === 1 ? "visit" : "visits"}{" "}
                            awaiting submission
                          </small>
                        </div>
                        {page === "Invoices" && week === item.week ? (
                          <em>Ready to submit</em>
                        ) : (
                          <button
                            onClick={() => {
                              setWeek(item.week);
                              go("Invoices");
                            }}
                          >
                            Review week <ArrowRight />
                          </button>
                        )}
                      </header>
                    </article>
                  ))}
                </div>
              )}
              {notice && (
                <p role="status">
                  <Check />
                  {notice}
                </p>
              )}
              {overview && db.doctors.some((d) => !approved(d)) && (
                <article>
                  <header style={{ margin: 0 }}>
                    <span>
                      <b>Therapist onboarding</b>
                      <small>
                        {admin
                          ? db.doctors.filter(
                              (d) => d.application?.status === "Submitted",
                            ).length + " awaiting review"
                          : "Try the new clinician journey with a fictional profile."}
                      </small>
                    </span>
                    <button
                      onClick={() => {
                        if (admin) go("Clinicians");
                        else {
                          setRole(db.doctors.find((d) => !approved(d))!.id);
                          go("Overview");
                        }
                      }}
                    >
                      {admin ? "View clinicians" : "Preview onboarding"}
                      <ArrowRight />
                    </button>
                  </header>
                </article>
              )}
              {overview && (
                <>
                  <div className="stats">
                    {(
                      [
                        ["Patients", Users, "Active patients", active.length],
                        [
                          "Schedule",
                          CalendarDays,
                          "Visits today",
                          scheduled.length,
                        ],
                        [
                          "SOP library",
                          ClipboardCheck,
                          "Patients with open SOPs",
                          pending.length,
                        ],
                      ] as const
                    ).map(([k, Icon, label, n]) => (
                      <button
                        key={k}
                        onClick={() => {
                          setDay(today);
                          go(k);
                        }}
                      >
                        <Icon />
                        <span>
                          {label}
                          <b>{n}</b>
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="columns">
                    <div>{agenda}</div>
                    <div>
                      {billing}
                      <article>
                        <h2>Open SOPs</h2>
                        {!pending.length && <p>All caught up.</p>}
                        {pending.slice(0, 3).map((p) => (
                          <button
                            className="line person"
                            key={p.id}
                            onClick={() => open(p.id)}
                          >
                            <span>
                              {p.name}
                              <small>
                                {
                                  p.tasks.find((t) => t.done.includes(false))
                                    ?.title
                                }
                              </small>
                            </span>
                            <ChevronRight />
                          </button>
                        ))}
                      </article>
                    </div>
                  </div>
                </>
              )}
              {profile && (
                <article>
                  <header>
                    <h2>{doctor(role).name}</h2>
                    <em>Approved</em>
                  </header>
                  <p>
                    {doctor(role).specialty} · {money(doctor(role).rate)} per
                    visit
                  </p>
                  <p>
                    This demo account was already active. No onboarding records
                    are attached.
                  </p>
                </article>
              )}
              {page === "Schedule" && agenda}
              {page === "Clinicians" && (
                <article>
                  <header>
                    <h2>Access</h2>
                  </header>
                  <p>
                    <b>Practice owner · full access</b>
                  </p>
                  <ul>
                    {ownerAccess.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p>
                    <small>
                      Clinicians added later get limited access, chosen when
                      they are added. There is one clinician today.
                    </small>
                  </p>
                </article>
              )}
              {page === "Clinicians" && (
                <article>
                  <header>
                    <h2>Clinician directory</h2>
                    <select
                      aria-label="Filter by approval status"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    >
                      <option value="">All statuses</option>
                      {[
                        "Submitted",
                        "Changes requested",
                        "Draft",
                        "Approved",
                      ].map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </header>
                  {query &&
                    !db.doctors.some(
                      (d) => (d.application?.status ?? "Approved") === query,
                    ) && <p>No clinicians with this status.</p>}
                  {db.doctors
                    .filter(
                      (d) =>
                        !query ||
                        (d.application?.status ?? "Approved") === query,
                    )
                    .map((d) => (
                      <div className="line" key={d.id}>
                        {avatar(d.name)}
                        <span>
                          {d.name}
                          <small>
                            {d.specialty} · {money(d.rate)} per visit
                          </small>
                        </span>
                        {d.role === "owner" && (
                          <em className="blue">Owner · full access</em>
                        )}
                        {approved(d) && (
                          <small>
                            {active.filter((p) => p.owner === d.id).length}{" "}
                            active
                          </small>
                        )}
                        {d.application && (
                          <button onClick={() => go("Clinicians", d.id)}>
                            {d.application.status} <ChevronRight />
                          </button>
                        )}
                      </div>
                    ))}
                </article>
              )}
              {page === "Patients" && !patient && (
                <article>
                  <label>
                    <Search />
                    <input
                      type="search"
                      placeholder="Search patients"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  {patients
                    .filter((p) =>
                      (p.name + " " + p.id)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((p) => (
                      <button
                        key={p.id}
                        className="line person"
                        onClick={() => open(p.id)}
                      >
                        {avatar(p.name)}
                        <span>
                          {p.name}
                          <small>
                            {p.id} · {p.focus}
                          </small>
                        </span>
                        {admin && doctor(p.owner).name}
                        <em>{p.active ? "Active" : "Discharged"}</em>
                        <ChevronRight />
                      </button>
                    ))}
                  {!patients.some((p) =>
                    (p.name + " " + p.id)
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  ) && <p>No patients found.</p>}
                </article>
              )}
              {patient && (
                <>
                  <article>
                    <header>
                      <span>
                        {patient.id} · {patient.focus}
                        <small>
                          {doctor(patient.owner).name} ·{" "}
                          {patient.active ? "Active" : "Discharged"}
                        </small>
                      </span>
                      {admin && (
                        <label>
                          Assign to
                          <select
                            value={patient.owner}
                            onChange={(e) => {
                              const owner = e.target.value;
                              if (
                                db.visits.some(
                                  (v) =>
                                    v.patient === patient.id &&
                                    !v.completed &&
                                    db.visits.some(
                                      (x) =>
                                        x.owner === owner &&
                                        x.day === v.day &&
                                        x.time === v.time,
                                    ),
                                )
                              )
                                return setNotice(
                                  "Transfer blocked by a schedule conflict.",
                                );
                              save(
                                {
                                  patients: db.patients.map((p) =>
                                    p === patient ? { ...p, owner } : p,
                                  ),
                                  visits: db.visits.map((v) =>
                                    v.patient === patient.id && !v.completed
                                      ? {
                                          ...v,
                                          owner,
                                          rate: doctor(owner).rate,
                                        }
                                      : v,
                                  ),
                                },
                                "Transferred with open visits",
                              );
                            }}
                          >
                            {available.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <button
                        onClick={() =>
                          update(
                            { ...patient, active: !patient.active },
                            patient.active ? "Discharged" : "Reopened",
                          )
                        }
                        disabled={
                          patient.active &&
                          db.visits.some(
                            (v) => v.patient === patient.id && !v.completed,
                          )
                        }
                      >
                        {patient.active ? "Discharge" : "Reopen"}
                      </button>
                    </header>
                    {db.visits
                      .filter((v) => v.patient === patient.id)
                      .map((v) => (
                        <p key={v.id}>
                          {date(v.day)} · {v.time} · {doctor(v.owner).name} ·{" "}
                          {v.completed ? "Completed" : "Open visit"}
                        </p>
                      ))}
                  </article>
                  <div className="columns">
                    <article>
                      <header>
                        <h2>SOAP notes</h2>
                        {patient.active && !admin && add("SOAP note")}
                      </header>
                      {!patient.notes.length && <p>No notes recorded.</p>}
                      {patient.notes.map((n, i) => (
                        <div key={i}>
                          <b>
                            {doctor(n.author).name} · {date(n.date)}
                          </b>
                          <p style={{ whiteSpace: "pre-wrap" }}>{n.text}</p>
                        </div>
                      ))}
                    </article>
                    <article>
                      <h2>Patient SOPs</h2>
                      {patient.active && (
                        <select
                          aria-label="Add SOP"
                          value=""
                          onChange={(e) =>
                            update(
                              {
                                ...patient,
                                tasks: [
                                  ...patient.tasks,
                                  assignSop(e.target.value as Procedure, role),
                                ],
                              },
                              "SOP added",
                            )
                          }
                        >
                          <option value="" disabled>
                            Add SOP…
                          </option>
                          {Object.keys(procedures).map((t) => (
                            <option
                              disabled={patient.tasks.some(
                                (x) => x.title === t && x.done.includes(false),
                              )}
                              key={t}
                            >
                              {t}
                            </option>
                          ))}
                        </select>
                      )}
                      {patient.tasks.map((task, i) => (
                        <div key={i}>
                          <h3>
                            {task.title} · {task.done.filter(Boolean).length}/
                            {task.done.length}
                          </h3>
                          {procedures[task.title].map((t, j) => (
                            <label key={t}>
                              <input
                                type="checkbox"
                                disabled={!patient.active}
                                checked={task.done[j]}
                                onChange={() =>
                                  update({
                                    ...patient,
                                    tasks: patient.tasks.map((x, k) =>
                                      i === k
                                        ? {
                                            ...x,
                                            done: x.done.map((b, l) =>
                                              j === l ? !b : b,
                                            ),
                                          }
                                        : x,
                                    ),
                                  })
                                }
                              />
                              {t}
                            </label>
                          ))}
                        </div>
                      ))}
                    </article>
                  </div>
                </>
              )}
              {page === "SOP library" &&
                Object.entries(procedures).map(([title, steps]) => (
                  <article key={title}>
                    <h2>{title}</h2>
                    <p>{steps.join(" → ")}</p>
                    {active
                      .filter((p) =>
                        p.tasks.some(
                          (t) => t.title === title && t.done.includes(false),
                        ),
                      )
                      .map((p) => (
                        <button key={p.id} onClick={() => open(p.id)}>
                          {p.name}
                          <ChevronRight />
                        </button>
                      ))}
                    <button onClick={() => go("Patients")}>
                      Choose patient <ArrowRight />
                    </button>
                  </article>
                ))}
              {page === "Invoices" && !preview && !admin && (
                <a
                  href="/admin/team-demo?billing=1"
                  target="_blank"
                  rel="noopener"
                >
                  Try the Sunday to Monday demo <ArrowUpRight />
                </a>
              )}
              {page === "Invoices" && (
                <>
                  {!admin && billing}
                  <article>
                    <h2>{admin ? "Practice inbox" : "Invoice history"}</h2>
                    {!invoices.length && <p>No invoices submitted yet.</p>}
                    {invoices.map((i) => (
                      <div key={i.id} className="entry">
                        <header>
                          <span>
                            {i.id} · {doctor(i.owner).name}
                            <small>
                              Week of {date(i.week)} · {i.lines.length} visits
                            </small>
                          </span>
                          <b>{total(i.lines)}</b>
                          <em>{i.status}</em>
                        </header>
                        <details>
                          <summary>View items</summary>
                          {i.lines.map((v) => (
                            <p key={v.id}>
                              {date(v.day)} · {v.time} · {v.patient} ·{" "}
                              {money(v.rate)}
                            </p>
                          ))}
                        </details>
                        {i.reason && <p>{i.reason}</p>}
                        {admin && i.status === "Submitted" && (
                          <header>
                            <button onClick={() => review(i, "Returned")}>
                              Return for review
                            </button>
                            <button
                              className="primary"
                              onClick={() => review(i, "Approved")}
                            >
                              Approve
                            </button>
                          </header>
                        )}
                        {admin && i.status === "Approved" && (
                          <button onClick={() => review(i, "Paid")}>
                            Mark paid
                          </button>
                        )}
                        {!admin && i.status === "Returned" && (
                          <button onClick={() => setWeek(i.week)}>
                            Review week
                          </button>
                        )}
                      </div>
                    ))}
                  </article>
                </>
              )}
            </>
          )}
        </section>
      </div>
      {modal && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setModal("")}
        >
          <form onSubmit={form}>
            <header>
              <h2>{modal}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModal("")}
              >
                <X />
              </button>
            </header>
            <p>Use fictional details only.</p>
            {modal === "SOAP note" ? (
              fields.map((k) => (
                <label key={k}>
                  {k}
                  <textarea name={k} required maxLength={1000} />
                </label>
              ))
            ) : modal === "Book visit" ? (
              <>
                <label>
                  Patient
                  <select name="patient" defaultValue={record}>
                    {active.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    name="day"
                    defaultValue={patient ? today : day}
                    required
                  />
                </label>
                <label>
                  Time
                  <input type="time" name="time" required />
                </label>
              </>
            ) : (
              <>
                <label>
                  Full name
                  <input required name="name" pattern=".*\S.*" maxLength={60} />
                </label>
                <label>
                  {modal === "Add patient" ? "Care focus" : "Specialty"}
                  <input
                    name="focus"
                    required
                    pattern=".*\S.*"
                    maxLength={80}
                  />
                </label>
                {modal === "Add clinician" ? (
                  <label>
                    Fee per visit (£)
                    <input
                      name="rate"
                      type="number"
                      min="0.01"
                      max="10000"
                      step="0.01"
                      required
                    />
                  </label>
                ) : (
                  admin && (
                    <label>
                      Clinician
                      <select name="owner">
                        {available.map((d) => (
                          <option value={d.id} key={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary">
              {modal === "SOAP note" ? "Save note" : modal}
            </button>
          </form>
        </dialog>
      )}
    </div>
  );
}
