// Client-side: call an admin API route as the signed-in admin.
import { auth } from "@/lib/firebase";

export async function adminFetch(path: string, init?: RequestInit) {
  const token = await auth?.currentUser?.getIdToken().catch(() => null);
  if (!token) throw new Error("You're signed out. Sign in again.");
  const res = await fetch(path, {
    ...init,
    headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "Something went wrong.");
  return json;
}
