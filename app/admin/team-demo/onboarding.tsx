import { useState } from "react";
import type { Doctor, Application } from "./model";

import {
  Agreement,
  pack,
  documents,
  policies,
  signed,
  checks,
  routes,
} from "./agreements";
const evidence = ["HCPC registration", "Professional indemnity evidence"];
const contacts = [
  ["email", "Email"],
  ["phone", "Phone"],
  ["address", "Business address"],
  ["hcpc", "HCPC number"],
] as const;

export function Onboarding({
  doctor,
  admin,
  change,
}: {
  doctor: Doctor;
  admin: boolean;
  change: (a: Application) => void;
}) {
  const a = doctor.application!;
  const [signatory, setSignatory] = useState("");
  const [confirm, setConfirm] = useState(false);
  const editable =
    !admin && (a.status === "Draft" || a.status === "Changes requested");
  const agreements = documents(doctor);
  const reviewed =
    checks.every((k) => a.reviews?.includes(k)) &&
    routes.includes(a.route ?? "");
  const valid = [
    !!a.base &&
      contacts.every(
        ([k]) => a[k]?.trim() && (k !== "email" || /^\S+@\S+\.\S+$/.test(a[k])),
      ),
    agreements.every((doc) => signed(doc, doctor)),
    evidence.every((k) => a.checked.includes(k)),
    policies.every(([k]) => a.checked.includes(k)),
  ];
  const ready = valid.every(Boolean);
  const count =
    valid.filter(Boolean).length +
    (a.status === "Submitted" || a.status === "Approved" ? 1 : 0);
  function toggle(k: string) {
    if (editable)
      change({
        ...a,
        checked: a.checked.includes(k)
          ? a.checked.filter((x) => x !== k)
          : [...a.checked, k],
      });
  }
  function checklist(items: string[][], verb: string) {
    return items.map(([k, text]) => (
      <div key={k}>
        <h3>{k}</h3>
        <p>{text}</p>
        <label>
          <input
            type="checkbox"
            aria-label={k}
            disabled={!editable}
            checked={a.checked.includes(k)}
            onChange={() => toggle(k)}
          />
          {verb} · {doctor.name}
        </label>
      </div>
    ));
  }
  function step(i: number, title: string) {
    return (
      <header>
        <h2 id={"step-" + i} tabIndex={-1}>
          {i + 1}. {title}
        </h2>
        <em className={valid[i] ? "" : "blue"}>
          {valid[i] ? "Complete" : "Pending"}
        </em>
      </header>
    );
  }
  return (
    <div className="induction">
      <article className="bill">
        <header>
          <h2>
            {doctor.name} · {doctor.specialty}
          </h2>
          <em>{a.status}</em>
        </header>
        <progress value={count} max={5} aria-label="Onboarding progress" />
        <p>
          {count} of 5 steps complete ·{" "}
          {a.status === "Approved"
            ? "Clinical access enabled"
            : "Clinical access starts after approval"}
        </p>
        {a.reason && <p>Reviewer feedback — {a.reason}</p>}
        {editable && (
          <button
            className="primary"
            onClick={() =>
              change({
                ...a,
                email: "therapist@example.test",
                phone: "07700 900123",
                hcpc: "DEMO-001",
                base: "Scotland",
                address: "1 Example Street, Glasgow, Scotland",
              })
            }
          >
            Fill sample contact details
          </button>
        )}
      </article>
      <div
        className="stepLinks"
        role="group"
        aria-label="Jump to onboarding section"
      >
        {["Details", "Agreements", "Documents", "Policies", "Review"].map(
          (name, i) => (
            <button
              key={name}
              onClick={() => {
                const heading = document.getElementById("step-" + i);
                heading?.focus({ preventScroll: true });
                heading?.scrollIntoView({ block: "start" });
              }}
            >
              {i + 1}. {name}{" "}
              <em className={i < 4 && !valid[i] ? "blue" : ""}>
                {i === 4 ? a.status : valid[i] ? "Complete" : "Pending"}
              </em>
            </button>
          ),
        )}
      </div>
      <p>
        Demo only. Use fictional details. All signatures, documents and
        decisions are simulated.
      </p>
      <article>
        {step(0, "Personal details")}
        <div className="contactFields">
          <label>
            Practitioner base
            <select
              disabled={!editable}
              value={a.base ?? ""}
              onChange={(e) => change({ ...a, base: e.target.value })}
            >
              <option value="">Choose UK nation</option>
              {["Scotland", "England", "Wales", "Northern Ireland"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {contacts.map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                type={k === "email" ? "email" : "text"}
                disabled={!editable}
                maxLength={100}
                value={a[k] ?? ""}
                onChange={(e) => change({ ...a, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </article>
      <article>
        {step(1, "Agreements")}
        <p>
          Open and sign each draft using the fictional name. This contractor
          example uses illustrative fees, payment and notice periods. It
          requires legal review before use. Changing the contract details requires a
          matching signature.
        </p>
        <p>
          <b>
            Self-employed · £{(doctor.rate / 100).toFixed(2)} per completed
            visit
          </b>
          <br />
          Invoice each Monday · 14-day payment · 28-day notice · Scots law
        </p>
        <p>
          {agreements.filter((doc) => signed(doc, doctor)).length} of 3 signed ·{" "}
          {a.approvedAt ? "Practice approved" : "Practice signs after review"}
        </p>
        {agreements.map((doc) => (
          <Agreement
            key={doctor.id + doc.text + a.hcpc}
            doc={doc}
            doctor={doctor}
            editable={editable}
            change={change}
          />
        ))}
      </article>
      <article>
        {step(2, "Supporting documents")}
        <p>
          Use sample evidence only. The practice reviews the applicable
          safeguarding scheme separately. Do not attach criminal record
          certificates.
        </p>
        {evidence.map((k) => (
          <div key={k} className="line">
            <span>
              {k}
              <small>
                {a.checked.includes(k) ? "Sample PDF attached" : "Missing"}
              </small>
            </span>
            {editable && (
              <button aria-label={k} onClick={() => toggle(k)}>
                {a.checked.includes(k) ? "Remove" : "Attach sample"}
              </button>
            )}
          </div>
        ))}
      </article>
      <article>
        {step(3, "Practice policies")}
        {checklist(policies, "I acknowledge this sample policy")}
      </article>
      <article>
        <h2 id="step-4" tabIndex={-1}>
          5. Practice review
        </h2>
        {editable && (
          <>
            <p>
              Complete all four sections to send your profile to the practice
              admin.
            </p>
            <button
              className="primary"
              disabled={!ready}
              onClick={() => change({ ...a, status: "Submitted" })}
            >
              Submit for review
            </button>
          </>
        )}
        {admin && (a.status === "Submitted" || a.status === "Approved") && (
          <div>
            <h3>Practice checks · simulation only</h3>
            <p>
              Confirm the work location, patient groups and duties before
              selecting a route. Cross-border work needs individual review. No
              external checks run here.
            </p>
            <label>
              Safeguarding route
              <select
                value={a.route ?? ""}
                disabled={a.status === "Approved"}
                onChange={(e) =>
                  change({ ...a, route: e.target.value, reviews: [] })
                }
              >
                <option value="">Choose after assessment</option>
                {routes.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            {checks.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  disabled={!a.route || a.status === "Approved"}
                  checked={a.reviews?.includes(k) ?? false}
                  onChange={(e) =>
                    change({
                      ...a,
                      reviews: e.target.checked
                        ? [...(a.reviews ?? []), k]
                        : a.reviews?.filter((x) => x !== k),
                    })
                  }
                />
                {k}
              </label>
            ))}
            {a.status === "Submitted" && (
              <>
                <h3>Practice countersignature</h3>
                <label>
                  Type Alex Demo
                  <input
                    value={signatory}
                    onChange={(e) => setSignatory(e.target.value)}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={confirm}
                    onChange={(e) => setConfirm(e.target.checked)}
                  />
                  I accept all three documents for the practice in this
                  simulation.
                </label>
                <p>
                  Approving adds the practice signature and opens the fictional
                  workspace.
                </p>
              </>
            )}
            {a.approvedAt && <small>Demo approval · {a.approvedAt}</small>}
          </div>
        )}
        {a.status === "Submitted" &&
          (admin ? (
            <header>
              <button
                className="primary"
                disabled={
                  !ready ||
                  !reviewed ||
                  !confirm ||
                  signatory.trim() !== "Alex Demo"
                }
                onClick={() =>
                  change({
                    ...a,
                    status: "Approved",
                    reason: "",
                    signatory: signatory.trim(),
                    approvedAt: new Date().toISOString(),
                  })
                }
              >
                Approve clinician
              </button>
              <button
                onClick={() => {
                  const reason = window.prompt("What needs to change?")?.trim();
                  if (reason)
                    change({
                      ...a,
                      status: "Changes requested",
                      reviews: [],
                      reason,
                    });
                }}
              >
                Request changes
              </button>
            </header>
          ) : (
            <p>
              Awaiting review. Switch to Practice admin and open Clinicians to
              review this submission.
            </p>
          ))}
        {admin &&
          editable === false &&
          ["Draft", "Changes requested"].includes(a.status) && (
            <p>Waiting for the clinician to submit.</p>
          )}
        {a.signatory && ready && a.status === "Approved" && (
          <>
            <p>
              Practice countersigned by {a.signatory} · {a.approvedAt}
            </p>
            <a
              download="PhysioOnClick-signed-demo.txt"
              href={
                "data:text/plain;charset=utf-8," +
                encodeURIComponent(pack(doctor))
              }
            >
              Download countersigned pack
            </a>
          </>
        )}
        {a.status === "Approved" && (
          <p>
            Approved. This clinician can now receive patients and manage visits.
          </p>
        )}
      </article>
    </div>
  );
}
