"use client";

import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";

import { db } from "@/lib/firebase";
import { foundViaLabel } from "@/lib/found-via";

type Row = { foundVia: string; people: number; appointments: number };

/** Counts appointments and people by how they found us, from the owner's own entries. Hidden until one is recorded. */
export function AdminGrowthFoundVia() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [unrecorded, setUnrecorded] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!db) return;
        const snap = await getDocs(query(collection(db, "bookings"), orderBy("createdAt", "desc"), limit(500)));
        const byVia = new Map<string, { people: Set<string>; appointments: number }>();
        const noAnswer = new Set<string>();
        for (const doc of snap.docs) {
          const d = doc.data();
          if (d.status === "cancelled") continue;
          const person = String(d.patientId || d.bookedBy || doc.id);
          const via = typeof d.foundVia === "string" ? d.foundVia : "";
          if (!via) {
            noAnswer.add(person);
            continue;
          }
          const row = byVia.get(via) ?? { people: new Set<string>(), appointments: 0 };
          row.people.add(person);
          row.appointments += 1;
          byVia.set(via, row);
        }
        if (!live) return;
        setRows(
          [...byVia.entries()]
            .map(([foundVia, v]) => ({ foundVia, people: v.people.size, appointments: v.appointments }))
            .sort((a, b) => b.people - a.people),
        );
        setUnrecorded(noAnswer.size);
      } catch {
        // The rest of the Growth tab still works without this card.
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (!rows?.length) return null;
  const max = Math.max(1, ...rows.map((r) => r.people));
  return (
    <section className="admin-growth-card">
      <div className="admin-growth-card-head">
        <h3>Patients by how they found us</h3>
        <small>From the answer you pick when adding an appointment. Latest 500 bookings.</small>
      </div>
      <div className="admin-growth-funnel admin-growth-funnel--compact">
        {rows.map((row) => (
          <div key={row.foundVia} className="admin-growth-funnel-row">
            <span>{foundViaLabel(row.foundVia) || row.foundVia}</span>
            <strong>{row.people}</strong>
            <div><span style={{ width: `${Math.round((row.people / max) * 100)}%` }} /></div>
          </div>
        ))}
      </div>
      {unrecorded ? <p className="muted">{unrecorded} more not recorded yet.</p> : null}
    </section>
  );
}
