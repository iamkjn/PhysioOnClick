"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import type { AdminCalendarItem } from "@/app/api/admin/calendar/route";
import { auth } from "@/lib/firebase";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");
const todayKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

export function AdminCalendar() {
  const [month, setMonth] = useState(() => todayKey().slice(0, 7));
  const [items, setItems] = useState<AdminCalendarItem[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [googleConnected, setGoogleConnected] = useState(true);

  useEffect(() => {
    let stale = false;
    setStatus("loading");
    (async () => {
      try {
        const token = await auth?.currentUser?.getIdToken();
        const res = await fetch(`/api/admin/calendar?month=${month}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { items: AdminCalendarItem[]; googleConnected: boolean };
        if (stale) return;
        setItems(data.items);
        setGoogleConnected(data.googleConnected);
        setStatus("ready");
      } catch {
        if (!stale) setStatus("error");
      }
    })();
    return () => {
      stale = true;
    };
  }, [month]);

  const [year, m] = month.split("-").map(Number);
  const blanks = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const move = (by: number) => {
    setDay(null);
    setMonth(new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7));
  };
  const title = new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const shown = day ? items.filter((i) => i.date === day) : items;
  const longDay = (key: string) =>
    new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <div className="admin-cal">
      <div className="admin-cal-bar">
        <button type="button" className="admin-cal-nav" onClick={() => move(-1)} aria-label="Previous month">‹</button>
        <h2>{title}</h2>
        <button type="button" className="admin-cal-nav" onClick={() => move(1)} aria-label="Next month">›</button>
      </div>
      <div className="admin-cal-grid">
        {WEEKDAYS.map((d) => (
          <span key={d} className="admin-cal-head">{d}</span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const key = `${month}-${pad(i + 1)}`;
          const list = items.filter((item) => item.date === key);
          return (
            <button
              type="button"
              key={key}
              className={`admin-cal-day${key === day ? " is-selected" : ""}${key === todayKey() ? " is-today" : ""}`}
              onClick={() => setDay(key === day ? null : key)}
              aria-label={`${longDay(key)}, ${list.length} appointments`}
              aria-pressed={key === day}
            >
              <span>{i + 1}</span>
              {list.slice(0, 3).map((item, n) => (
                <em key={n} className={`admin-cal-chip is-${item.source}`}>{item.time} {item.title.split(":")[0]}</em>
              ))}
              {list.length > 3 ? <em className="admin-cal-more">+{list.length - 3} more</em> : null}
            </button>
          );
        })}
      </div>

      <h3 className="admin-cal-list-title">{day ? longDay(day) : "All appointments this month"}</h3>
      {status === "loading" ? <p className="muted">Loading…</p> : null}
      {status === "error" ? <p role="alert">The calendar could not load. Please refresh.</p> : null}
      {status === "ready" && !googleConnected ? <p className="muted">Google Calendar is not connected here, so only website bookings show.</p> : null}
      {status === "ready" && shown.length === 0 ? <p className="muted">Nothing booked.</p> : null}
      <ul className="admin-cal-list">
        {(status === "ready" ? shown : []).map((item, n) => (
          <li key={`${item.date}-${item.time}-${n}`} className={`is-${item.source}`}>
            <strong>{longDay(item.date)}{item.time ? `, ${item.time}` : ", all day"}</strong>
            <span>{item.title}</span>
            {item.where ? <span className="muted">{item.where}</span> : null}
            {item.bookingId ? <Link href={`/admin/session/${item.bookingId}`}>Open booking</Link> : <span className="muted">Added in Google Calendar</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
