"use client";

import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Calculator,
  CalendarPlus,
  CalendarCheck2,
  CalendarDays,
  FileText,
  LineChart,
  MessageSquare,
  Users,
  type LucideIcon,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { AdminShell } from "@/components/admin-shell";
import { useIsOwner } from "@/lib/use-is-owner";
import { AdminBookingsTable } from "@/components/admin-bookings-table";
import { AdminEnquiriesTable } from "@/components/admin-enquiries-table";
import { AdminGrowthDashboard } from "@/components/admin-growth-dashboard";
import { AdminLiveStats } from "@/components/admin-live-stats";

type Tab = "bookings" | "enquiries" | "stats" | "growth";

type QuickAction = {
  href: string;
  label: string;
  detail: string;
  icon: LucideIcon;
};

const QUICK_ACTIONS: QuickAction[] = [
  { href: "/admin/sessions", label: "Sessions", detail: "Today and upcoming", icon: CalendarDays },
  { href: "/admin/calendar", label: "Calendar", detail: "Month view of bookings", icon: CalendarCheck2 },
  { href: "/admin/patients", label: "Patients", detail: "Records and assessments", icon: Users },
  { href: "/admin/recovery", label: "Recovery tools", detail: "Exercises and motion", icon: Activity },
  { href: "/admin/library", label: "Library", detail: "Exercises and self-tests", icon: BookOpenCheck },
  { href: "/admin/invoices", label: "Invoices", detail: "Billing documents", icon: FileText },
];

// Shown to the practice owner only (lib/owner.ts).
const OWNER_ACTIONS: QuickAction[] = [
  { href: "/admin/appointments", label: "Add appointment", detail: "Patient, date, time, address", icon: CalendarPlus },
  { href: "/admin/price-checker", label: "Price checker", detail: "By postcode", icon: Calculator },
];

export function AdminDashboard() {
  const isOwner = useIsOwner();
  const [activeTab, setActiveTab] = useState<Tab>("bookings");
  const [newEnquiries, setNewEnquiries] = useState(0);

  useEffect(() => {
    function applyHashTab() {
      if (window.location.hash === "#growth") {
        setActiveTab("growth");
        document.getElementById("admin-dashboard-growth")?.scrollIntoView({ block: "start" });
      }
    }
    applyHashTab();
    window.addEventListener("hashchange", applyHashTab);
    return () => window.removeEventListener("hashchange", applyHashTab);
  }, []);

  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, "enquiries"), where("status", "==", "new"));
    return onSnapshot(q, (s) => setNewEnquiries(s.size));
  }, []);

  const tabs: { key: Tab; label: string; icon: LucideIcon }[] = [
    { key: "bookings", label: "Bookings", icon: CalendarCheck2 },
    { key: "enquiries", label: "Enquiries", icon: MessageSquare },
    { key: "stats", label: "Live stats", icon: BarChart3 },
    { key: "growth", label: "Growth", icon: LineChart },
  ];

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const currentIndex = tabs.findIndex((t) => t.key === activeTab);
    const nextIndex = e.key === "ArrowRight"
      ? (currentIndex + 1) % tabs.length
      : (currentIndex - 1 + tabs.length) % tabs.length;
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.key);
    document.getElementById(`admin-tab-${nextTab.key}`)?.focus();
  }

  return (
    <AdminShell>
      <span className="sr-only" role="status" aria-live="polite">
        {newEnquiries > 0 ? `${newEnquiries} new enquir${newEnquiries === 1 ? "y" : "ies"}` : ""}
      </span>

      <main className="admin-dashboard-main" id="main-content">
        <section className="admin-dashboard-hero" aria-labelledby="admin-dashboard-title">
          <div className="admin-dashboard-hero-copy">
            <span className="admin-dashboard-kicker">Practice overview</span>
            <h1 id="admin-dashboard-title">Your clinical workspace</h1>
            <p>Review today&apos;s work, respond to patients and keep care moving.</p>
          </div>
          <div className="admin-dashboard-hero-actions">
            <Link href="/admin/sessions" className="button admin-hero-primary">
              <CalendarDays aria-hidden="true" />
              Upcoming sessions
            </Link>
            <Link href="/admin/patients" className="button admin-hero-secondary">
              <Users aria-hidden="true" />
              Patient records
            </Link>
          </div>
          <div className="admin-dashboard-live-state">
            <span aria-hidden="true" />
            Live practice data
          </div>
        </section>

        <nav className="admin-quick-actions" aria-label="Admin shortcuts">
          {[...(isOwner ? OWNER_ACTIONS : []), ...QUICK_ACTIONS].map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.href} href={action.href} className="admin-quick-action">
                <span className="admin-quick-action-icon"><Icon aria-hidden="true" /></span>
                <span className="admin-quick-action-copy">
                  <strong>{action.label}</strong>
                  <small>{action.detail}</small>
                </span>
                <ArrowRight className="admin-quick-action-arrow" aria-hidden="true" />
              </Link>
            );
          })}
        </nav>

        <section className="admin-dashboard-workspace" id="admin-dashboard-growth" aria-labelledby="admin-activity-title">
          <div className="admin-dashboard-workspace-head">
            <div>
              <span className="dashboard-eyebrow">Operations</span>
              <h2 id="admin-activity-title">Practice activity</h2>
            </div>
            {newEnquiries > 0 && (
              <button type="button" className="admin-attention-button" onClick={() => setActiveTab("enquiries")}>
                <span aria-hidden="true" />
                {newEnquiries} new enquir{newEnquiries === 1 ? "y" : "ies"}
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Admin dashboard sections"
            onKeyDown={handleTabKeyDown}
            className="admin-dashboard-tabs"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  id={`admin-tab-${tab.key}`}
                  role="tab"
                  aria-selected={active}
                  aria-controls={`admin-tabpanel-${tab.key}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  className={`admin-tab-button${active ? " is-active" : ""}`}
                >
                  <Icon aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.key === "enquiries" && newEnquiries > 0 && (
                    <span className="admin-tab-count" aria-label={`${newEnquiries} new`}>{newEnquiries}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="admin-dashboard-panel">
            <div id="admin-tabpanel-bookings" role="tabpanel" aria-labelledby="admin-tab-bookings" hidden={activeTab !== "bookings"}>
              {activeTab === "bookings" && <AdminBookingsTable />}
            </div>
            <div id="admin-tabpanel-enquiries" role="tabpanel" aria-labelledby="admin-tab-enquiries" hidden={activeTab !== "enquiries"}>
              {activeTab === "enquiries" && <AdminEnquiriesTable />}
            </div>
            <div id="admin-tabpanel-stats" role="tabpanel" aria-labelledby="admin-tab-stats" hidden={activeTab !== "stats"}>
              {activeTab === "stats" && <AdminLiveStats />}
            </div>
            <div id="admin-tabpanel-growth" role="tabpanel" aria-labelledby="admin-tab-growth" hidden={activeTab !== "growth"}>
              {activeTab === "growth" && <AdminGrowthDashboard />}
            </div>
          </div>
        </section>
      </main>
    </AdminShell>
  );
}
