export const procedures = {
  "Initial assessment": [
    "Confirm identity and consent",
    "Record assessment",
    "Share care plan",
  ],
  "Progress review": [
    "Review previous goals",
    "Record changes",
    "Agree next steps",
  ],
  Discharge: [
    "Review outcomes",
    "Share discharge summary",
    "Document follow-up arrangements",
  ],
};
export type Procedure = keyof typeof procedures;
export type Application = {
  signatures?: import("./agreements").Signature[];
  route?: string;
  reviews?: string[];
  approvedAt?: string;
  signatory?: string;
  address?: string;
  base?: string;
  status: "Draft" | "Submitted" | "Changes requested" | "Approved";
  email: string;
  phone: string;
  hcpc: string;
  checked: string[];
  reason: string;
};
export function application(): Application {
  return {
    status: "Draft",
    email: "",
    phone: "",
    hcpc: "",
    checked: [],
    reason: "",
  };
}
export const trainee: Doctor = {
  id: "demo-new",
  name: "Isla Reed",
  specialty: "Community physiotherapy",
  rate: 3500,
  application: application(),
};
export const approved = (d: Doctor) =>
  !d.application || d.application.status === "Approved";
// Access is by role. Today there is one clinician, the practice owner, with
// full access. Clinicians added later get a limited role (set when added).
export const ownerAccess = [
  "All patients, records and SOPs",
  "Schedule for every clinician",
  "Invoices: submit, approve, return, mark paid",
  "Clinicians: add, approve and set their access",
  "Practice admin: growth, enquiries and bookings",
];
export type Doctor = {
  role?: "owner" | "clinician";
  application?: Application;
  id: string;
  name: string;
  specialty: string;
  rate: number;
};
export type Patient = {
  id: string;
  name: string;
  focus: string;
  owner: string;
  active: boolean;
  tasks: { title: Procedure; done: boolean[]; author: string }[];
  notes: { author: string; date: string; text: string }[];
};
export type Visit = {
  id: string;
  patient: string;
  owner: string;
  day: string;
  time: string;
  rate: number;
  completed: boolean;
};
export type Invoice = {
  id: string;
  owner: string;
  week: string;
  lines: Visit[];
  status: "Submitted" | "Returned" | "Approved" | "Paid";
  reason?: string;
};
export type Practice = {
  doctors: Doctor[];
  patients: Patient[];
  visits: Visit[];
  invoices: Invoice[];
};

export function shift(day: string, n: number) {
  const date = new Date(day + "T12:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}
export function monday(day: string) {
  return shift(day, -((new Date(day + "T12:00Z").getUTCDay() + 6) % 7));
}
export function eligible(data: Practice, owner: string, week: string) {
  return data.visits.filter(
    (v) =>
      v.completed &&
      v.owner === owner &&
      monday(v.day) === week &&
      !data.invoices.some(
        (i) => i.status !== "Returned" && i.lines.some((l) => l.id === v.id),
      ),
  );
}
export const ukDay = (now = new Date()) =>
  now.toLocaleDateString("sv-SE", { timeZone: "Europe/London" });

export function openForBilling(week: string, today: string) {
  return week === monday(week) && shift(week, 7) <= today;
}

// One in-app reminder per outstanding week. Derive it from current visits so
// submitting clears it immediately and a returned invoice reopens it.
export function reminders(data: Practice, owner: string, today: string) {
  if (!data.doctors.some((d) => d.id === owner && approved(d))) return [];
  const weeks = new Set(
    data.visits
      .filter((v) => v.owner === owner && v.completed)
      .map((v) => monday(v.day)),
  );
  return [...weeks]
    .sort()
    .filter((w) => openForBilling(w, today))
    .map((week) => ({ week, lines: eligible(data, owner, week) }))
    .filter((item) => item.lines.length);
}

export function submit(
  data: Practice,
  owner: string,
  week: string,
  today: string,
): Practice {
  if (
    !openForBilling(week, today) ||
    !data.doctors.some((d) => d.id === owner && approved(d))
  )
    return data;
  const lines = eligible(data, owner, week);
  if (!lines.length) return data;
  const invoice: Invoice = {
    id:
      "POC-" +
      (1 + Math.max(1000, ...data.invoices.map((i) => Number(i.id.slice(4))))),
    owner,
    week,
    lines,
    status: "Submitted",
  };
  return {
    ...data,
    invoices: [invoice, ...data.invoices],
  };
}
export function assignSop(title: Procedure, author: string) {
  return { title, author, done: procedures[title].map(() => false) };
}
export function sample(today: string): Practice {
  // One clinician for now: Shivaliba Zala, practice owner, full access.
  // Every patient, visit and invoice sits under her.
  const doctors: Doctor[] = [
    {
      id: "a",
      name: "Shivaliba Zala",
      specialty: "Neurological and musculoskeletal physiotherapy",
      rate: 8000,
      role: "owner",
    },
  ];
  const patients = [
    ["Olivia Bennett", "Shoulder mobility"],
    ["Ethan Walsh", "Knee rehabilitation"],
    ["Amelia Grant", "Lower back pain"],
    ["Noah Campbell", "Ankle recovery"],
    ["Sophie Martin", "Neck mobility"],
    ["Lucas Brown", "Hip rehabilitation"],
    ["Ava Kelly", "Sports injury"],
    ["Daniel Scott", "Running assessment"],
  ].map(([name, focus], i) => {
    const owner = "a";
    const task = assignSop(
      i % 2 ? "Initial assessment" : "Progress review",
      owner,
    );
    task.done = [true, i % 2 === 0, i === 0];
    return {
      name,
      focus,
      owner,
      id: "PT-" + (301 + i),
      active: true,
      tasks: [task],
      notes: [],
    };
  });
  const times = [
    "09:00",
    "10:15",
    "11:30",
    "14:00",
    "15:30",
    "16:00",
    "10:00",
    "15:00",
  ];
  const visits = patients.flatMap((p, i) =>
    [0, 1].flatMap((offset) => {
      if (!offset && i === 5) return [];
      return [
        {
          patient: p.id,
          id: p.id + "-" + offset,
          owner: "a",
          day: offset ? shift(monday(today), -7 + (i % 5)) : today,
          time: times[i],
          rate: doctors[0].rate,
          completed: !!offset || i < 2,
        },
      ];
    }),
  );
  // Two weeks ago: three completed visits, already invoiced and waiting for review.
  const older = patients.slice(0, 3).map((p, i) => ({
    patient: p.id,
    id: p.id + "-2",
    owner: "a",
    day: shift(monday(today), -14 + i),
    time: times[i],
    rate: doctors[0].rate,
    completed: true,
  }));
  return submit(
    {
      doctors,
      patients,
      visits: [...visits, ...older],
      invoices: [],
    },
    "a",
    shift(monday(today), -14),
    today,
  );
}
