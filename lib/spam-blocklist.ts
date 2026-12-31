// lib/spam-blocklist.ts
// Server-side lookup of senders the owner has marked as spam (Admin → Enquiries →
// "Mark as spam"). They are stored in the `blockedSenders` collection, one document
// per email address / phone number (ids from `senderKeys`).
import { getAdminDb } from "@/lib/firebase-admin";
import { senderKeys } from "@/lib/spam-check";

type AdminDb = NonNullable<ReturnType<typeof getAdminDb>>;

/**
 * True when this email address or phone number was marked as spam before.
 * Fails open: if the lookup breaks, the message is delivered as normal, because
 * losing a real patient's message is worse than letting one pitch through.
 */
export async function isBlockedSender(db: AdminDb, input: { email?: string; phone?: string }): Promise<boolean> {
  try {
    for (const key of senderKeys(input)) {
      const snap = await db.collection("blockedSenders").doc(key).get();
      if (snap.exists) return true;
    }
  } catch (error) {
    console.error("[spam] blocklist lookup failed; delivering normally", error);
  }
  return false;
}
