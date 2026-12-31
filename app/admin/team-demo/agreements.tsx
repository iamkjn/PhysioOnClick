import { contract, version } from "./contract";
import { useState } from "react";
import type { Doctor, Application } from "./model";

export const policies = [
  [
    "Confidentiality and data protection",
    "Access only assigned cases for authorised purposes. Use approved systems, protect devices and report loss, mistaken disclosure or unauthorised access immediately to the privacy lead.",
  ],
  [
    "Safeguarding and escalation",
    "Follow the pathway for the patient's location and age. Act on immediate danger, notify the safeguarding lead promptly, escalate unresolved concerns and document actions.",
  ],
  [
    "Incident reporting and openness",
    "Make the situation safe, record facts, alert the clinical lead promptly and be open with the person affected. Cooperate with investigations and any required external reporting.",
  ],
  [
    "Remote care and consent",
    "Confirm identity, current location, privacy and an emergency contact route. Explain options and limitations, obtain valid consent and arrange a suitable alternative when video care is unsafe.",
  ],
  [
    "Complaints and records",
    "Explain how to complain, forward concerns promptly and preserve the original clinical record. Date and attribute any corrections.",
  ],
  [
    "Professional conduct and inclusion",
    "Maintain boundaries, disclose conflicts, arrange reasonable communication support and raise concerns without discrimination or retaliation.",
  ],
];
export const checks = [
  "Identity, current HCPC entry, restrictions and relevant competence checked",
  "Appropriate indemnity confirmed for the proposed work and locations",
  "Engagement status, tax treatment, work eligibility and contract route reviewed",
  "Role, patient groups and jurisdictions assessed. Applicable safeguarding checks completed",
  "Clinical escalation routes, privacy responsibilities and practice terms reviewed",
];
export const routes = [
  "Scotland · PVG",
  "England or Wales · DBS",
  "Northern Ireland · AccessNI",
  "Multiple jurisdictions · individual assessment",
];

export function documents(d: Doctor) {
  return [
    {
      title: "Self-employed physiotherapist services agreement",
      sections: contract(d),
    },
    {
      title: "Therapist portal terms and conditions",
      sections: [
        [
          "Individual access",
          "Use only your own account, enable required authentication and keep credentials private. Never share access with a colleague. Report suspected compromise immediately.",
        ],
        [
          "Clinical use",
          "Check the correct patient and assignment before each entry. Record assessment, consent, decisions, advice and follow-up promptly. Never use the portal as an emergency response channel.",
        ],
        [
          "Handling information",
          "Use approved private locations, devices and channels. Do not record calls, copy records into personal storage or disclose information outside agreed purposes without proper authority. Follow the agreed disclosure and safeguarding procedures.",
        ],
        [
          "Privacy responsibilities",
          "Before access, document each party’s data protection role, lawful bases, sharing arrangements, retention and incident contacts. Forward requests for records and corrections promptly. Comply with any applicable separate data processing or sharing agreement.",
        ],
        [
          "Audit and suspension",
          "The practice may review access and changes for authorised safety and security purposes as described in its staff privacy notice. Report errors and outages promptly and follow the agreed continuity plan. Access ends on withdrawal of authority.",
        ],
      ],
    },
    {
      title: "Onboarding documents declaration",
      sections: [
        [
          "Accuracy",
          `I, ${d.name}, confirm that my submitted professional details and evidence are accurate and current. I will correct errors promptly and report changes affecting my ability to practise.`,
        ],
        [
          "Verification",
          "I understand the practice will check my identity, HCPC status, competence, cover and appropriate safeguarding route before allocating work. I will provide only the evidence requested through approved channels.",
        ],
        [
          "Continuing responsibilities",
          "I will follow the policies listed below, complete relevant training and tell the practice about material changes. This declaration does not authorise unrestricted background checks or replace the practice’s privacy notice.",
        ],
        ...policies,
      ],
    },
  ].map(({ title, sections }) => ({
    title,
    version,
    text: sections.map(([heading, body]) => heading + "\n" + body).join("\n\n"),
  }));
}
type Draft = ReturnType<typeof documents>[number];
export type Signature = Draft & { name: string; at: string; hcpc: string };
export function signed(doc: Draft, d: Doctor) {
  return d.application?.signatures?.find(
    (s) =>
      s.name === d.name &&
      s.version === doc.version &&
      s.title === doc.title &&
      s.text === doc.text &&
      s.hcpc === d.application?.hcpc,
  );
}
export function Agreement({
  doc,
  doctor,
  editable,
  change,
}: {
  doc: Draft;
  doctor: Doctor;
  editable: boolean;
  change: (a: Application) => void;
}) {
  const a = doctor.application!;
  const [name, setName] = useState("");
  const [accept, setAccept] = useState(false);
  const receipt = signed(doc, doctor);
  return (
    <details className="contract" open={receipt ? false : undefined}>
      <summary>
        {doc.title} · {receipt ? "Signed" : "Review draft"}
      </summary>
      <small>{doc.version} · Illustrative only · No legal effect</small>
      {doc.text.split("\n\n").map((section) => {
        const [title, body] = section.split("\n");
        return (
          <div key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        );
      })}
      {receipt ? (
        <>
          <p>
            Demo signed by {receipt.name} · {receipt.at}
          </p>
          <a
            download={doc.title + ".txt"}
            href={
              "data:text/plain;charset=utf-8," +
              encodeURIComponent(
                [
                  "SIMULATION ONLY — NO LEGAL EFFECT",
                  doc.title,
                  doc.version,
                  doc.text,
                  receipt.name,
                  receipt.hcpc,
                  receipt.at,
                ].join("\n\n"),
              )
            }
          >
            Download demo copy
          </a>
        </>
      ) : editable ? (
        <div>
          <label>
            Type {doctor.name}{" "}
            <input
              type="text"
              value={name}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={accept}
              onChange={(e) => setAccept(e.target.checked)}
            />
            I have reviewed this draft and agree for this simulation.
          </label>
          {!a.hcpc.trim() && <p>Enter a fictional HCPC number first.</p>}
          <button
            className="primary"
            disabled={
              !a.address?.trim() ||
              !a.base ||
              !a.email.trim() ||
              !accept ||
              name.trim() !== doctor.name ||
              !a.hcpc.trim()
            }
            onClick={() =>
              change({
                ...a,
                signatures: [
                  ...(a.signatures ?? []),
                  {
                    ...doc,
                    name: doctor.name,
                    hcpc: a.hcpc,
                    at: new Date().toISOString(),
                  },
                ],
              })
            }
          >
            Sign demo document
          </button>
        </div>
      ) : (
        <p>No matching signature for this version.</p>
      )}
    </details>
  );
}

export function pack(d: Doctor) {
  const a = d.application!;
  return [
    "DEV SIMULATION ONLY — NO LEGAL EFFECT",
    version,
    ...documents(d).map((doc) => {
      const sig = signed(doc, d);
      return [
        doc.title,
        doc.text,
        sig ? "Practitioner · " + sig.name + " · " + sig.at : "Unsigned",
      ].join("\n\n");
    }),
    a.approvedAt && a.signatory
      ? "Practice representative · " + a.signatory + " · " + a.approvedAt
      : "Awaiting practice countersignature",
  ].join("\n\n");
}
