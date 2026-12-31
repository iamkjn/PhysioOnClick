"use client";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { isAdminUser } from "@/lib/admin-auth";
import { AdminSignIn } from "@/components/admin-sign-in";
import { SkeletonStatGrid } from "@/components/skeleton";
import Workspace from "@/app/admin/team-demo/workspace";

// Same admin check as components/admin-auth-gate.tsx. The workspace holds
// fictional data only (kept in this browser tab), but it is an internal tool,
// so it is shown to signed-in admins only.
export function AdminTeamDemoGate() {
  const [status, setStatus] = useState<"loading" | "out" | "forbidden" | "in">("loading");

  useEffect(() => {
    if (!auth) { setStatus("out"); return; }
    return onAuthStateChanged(auth, async (user) => {
      if (!user) { setStatus("out"); return; }
      try {
        setStatus((await isAdminUser(user)) ? "in" : "forbidden");
      } catch (error) {
        console.error("admin auth check failed", error);
        setStatus("out");
      }
    });
  }, []);

  if (status === "loading") {
    return (
      <div className="admin-gate-screen admin-gate-screen-wide">
        <div className="admin-gate-card admin-gate-card-wide">
          <div className="admin-gate-icon" />
          <SkeletonStatGrid count={4} />
        </div>
      </div>
    );
  }
  if (status === "out") return <AdminSignIn />;
  if (status === "forbidden") {
    return (
      <div className="admin-gate-screen">
        <div className="admin-gate-card admin-gate-card-centered">
          <p className="admin-gate-message">
            This account doesn&apos;t have admin access to PhysioOnClick.
          </p>
          <button onClick={() => auth && signOut(auth)} className="admin-gate-button">
            Sign out
          </button>
        </div>
      </div>
    );
  }
  return <Workspace />;
}
