import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  eligible,
  monday,
  sample,
  submit,
  reminders,
  ukDay,
} from "@/app/admin/team-demo/model";
import Workspace from "@/app/admin/team-demo/workspace";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
describe("practice preview", () => {
  it("groups Monday through Sunday across year boundaries", () => {
    expect(monday("2027-01-03")).toBe("2026-12-28");
    expect(monday("2027-01-04")).toBe("2027-01-04");
  });
  it("only charges the clinician's completed visits once, with traceable returns", () => {
    const db = sample("2026-12-22");
    const week = "2026-12-21";
    const sent = submit(db, "a", week, "2026-12-28");
    expect(sent.invoices[0].lines.map((l) => l.patient)).toEqual([
      "PT-301",
      "PT-302",
    ]);
    expect(submit(sent, "a", week, "2026-12-28")).toBe(sent);
    expect(eligible(sent, "b", week)).toHaveLength(0);
    sent.invoices[0].status = "Returned";
    const next = submit(sent, "a", week, "2026-12-28");
    expect(next.invoices[0].id).not.toBe(sent.invoices[0].id);
    expect(next.invoices[1].status).toBe("Returned");
    expect(eligible(next, "a", week)).toHaveLength(0);
  });
  it("has one clinician, Shivaliba, with every patient, visit and invoice under her", () => {
    const db = sample("2026-12-22");
    expect(db.doctors.map((d) => [d.name, d.role])).toEqual([
      ["Shivaliba Zala", "owner"],
    ]);
    expect(db.patients).toHaveLength(8);
    expect(db.patients.every((p) => p.owner === "a")).toBe(true);
    expect(db.visits.every((v) => v.owner === "a")).toBe(true);
    expect(db.invoices.length).toBeGreaterThan(0);
    expect(db.invoices.every((i) => i.owner === "a")).toBe(true);
  });
  it("opens as the practice owner with full access and shows access rules for later clinicians", async () => {
    render(<Workspace />);
    const view = (await screen.findByLabelText("View as")) as HTMLSelectElement;
    expect(view.value).toBe("admin");
    expect(
      screen.getByRole("option", {
        name: /Shivaliba Zala · Practice owner \(full access\)/,
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByText("Olivia Bennett")[0]);
    expect(screen.getAllByText("Olivia Bennett").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Clinicians"));
    expect(screen.getByText("Practice owner · full access")).toBeInTheDocument();
    expect(screen.getByText("Owner · full access")).toBeInTheDocument();
    expect(screen.getByText(/limited access/)).toBeInTheDocument();
    expect(screen.queryByText("Maya Patel")).toBeNull();
    expect(screen.queryByText("James Fraser")).toBeNull();
    expect(screen.queryByText("Isla Reed")).toBeNull();
    fireEvent.change(view, { target: { value: "a" } });
    expect(screen.getByText("Hello, Shivaliba")).toBeInTheDocument();
  });
});

it("gates practice access until onboarding has been submitted and approved", async () => {
  window.history.replaceState(null, "", "/?signing=1");
  try {
    await gate();
  } finally {
    window.history.replaceState(null, "", "/");
  }
});
async function gate() {
  render(<Workspace />);
  const view = await screen.findByLabelText("View as");
  expect(screen.queryByText("Patients")).toBeNull();
  expect(screen.getByText("Submit for review")).toBeDisabled();
  fireEvent.click(screen.getByText("Fill sample contact details"));
  document
    .querySelectorAll("details.contract")
    .forEach((el) => el.setAttribute("open", ""));
  screen.getAllByRole("checkbox").forEach((x) => fireEvent.click(x));
  screen
    .getAllByText("Sign demo document")
    .forEach((x) => expect(x).toBeDisabled());
  screen
    .getAllByLabelText("Type Isla Reed")
    .forEach((x) => fireEvent.change(x, { target: { value: "Isla Reed" } }));
  screen.getAllByText("Sign demo document").forEach((x) => fireEvent.click(x));
  expect(screen.getAllByText("Download demo copy")).toHaveLength(3);
  screen.getAllByText("Attach sample").forEach((x) => fireEvent.click(x));
  fireEvent.click(screen.getByText("Submit for review"));
  expect(screen.queryByText("Patients")).toBeNull();
  fireEvent.change(view, { target: { value: "admin" } });
  fireEvent.click(screen.getByText("Clinicians"));
  fireEvent.change(screen.getByLabelText("Filter by approval status"), {
    target: { value: "Submitted" },
  });
  expect(screen.queryByText("Musculoskeletal", { exact: false })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Submitted" }));
  expect(screen.getByText("Approve clinician")).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Safeguarding route"), {
    target: { value: "Scotland · PVG" },
  });
  screen
    .getAllByRole("checkbox")
    .filter((x) => !x.hasAttribute("disabled"))
    .forEach((x) => fireEvent.click(x));
  expect(screen.getByText("Approve clinician")).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Type Alex Demo"), {
    target: { value: "Alex Demo" },
  });
  fireEvent.click(screen.getByText("Approve clinician"));
  expect(screen.getByText("Download countersigned pack")).toBeInTheDocument();
  fireEvent.change(view, { target: { value: "demo-new" } });
  expect(screen.getByText("Patients")).toBeInTheDocument();
  expect(screen.getByText("Hello, Isla")).toBeInTheDocument();
  fireEvent.click(screen.getByText("My profile"));
  expect(screen.getByLabelText("HCPC number")).toBeDisabled();
  expect(
    screen.getByRole("button", { name: /3. Documents Complete/ }),
  ).toBeInTheDocument();
}

import { documents, signed } from "@/app/admin/team-demo/agreements";
import { trainee, application } from "@/app/admin/team-demo/model";
it("matches signatures to the exact rate, location and document version", () => {
  const d = {
    ...trainee,
    application: { ...application(), base: "Scotland", hcpc: "DEMO" },
  };
  const doc = documents(d)[0];
  const signer = {
    ...d,
    application: {
      ...d.application,
      signatures: [{ ...doc, name: d.name, at: "2026-12-22", hcpc: "DEMO" }],
    },
  };
  expect(signed(doc, signer)).toBeDefined();
  expect(signed(documents({ ...d, rate: 5000 })[0], signer)).toBeUndefined();
  expect(
    signed(
      documents({ ...d, application: { ...d.application, base: "Wales" } })[0],
      signer,
    ),
  ).toBeUndefined();
  expect(signed({ ...doc, version: "future" }, signer)).toBeUndefined();
});

it("locks current visits until Monday in UK summer time and keeps overdue weeks available", () => {
  const sunday = ukDay(new Date("2026-06-28T22:59:59Z"));
  const next = ukDay(new Date("2026-06-28T23:00:00Z"));
  expect(sunday).toBe("2026-06-28");
  expect(next).toBe("2026-06-29");
  const db = sample(sunday);
  const week = monday(sunday);
  expect(submit(db, "a", week, sunday)).toBe(db);
  expect(reminders(db, "a", sunday).map((r) => r.week)).not.toContain(week);
  expect(reminders(db, "a", next).filter((r) => r.week === week)).toHaveLength(
    1,
  );
  expect(reminders(db, "b", next)).toEqual([]);
  const paid = submit(db, "a", week, "2026-06-30");
  expect(paid).not.toBe(db);
  expect(reminders(paid, "a", next).map((r) => r.week)).not.toContain(week);
  paid.invoices[0].status = "Returned";
  expect(reminders(paid, "a", next).map((r) => r.week)).toContain(week);
});

it("previews the Monday reminder and clears it on submission", async () => {
  window.history.replaceState(null, "", "/?billing=1");
  try {
    render(<Workspace />);
    expect(await screen.findByText("Locked until Monday")).toBeDisabled();
    expect(screen.queryByText(/Weekly invoice reminder/)).toBeNull();
    fireEvent.click(screen.getByText("Advance to Monday"));
    expect(
      screen.getByText(/Weekly invoice reminder · £160.00/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText("Submit to PhysioOnClick"));
    expect(screen.queryByText(/Weekly invoice reminder/)).toBeNull();
    expect(screen.getByText("Submit to PhysioOnClick")).toBeDisabled();
  } finally {
    window.history.replaceState(null, "", "/");
  }
});
