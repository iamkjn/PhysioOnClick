// Server-only: gives a patient who paid through an open pay link their portal
// account, then attaches the paid package to it. An existing record is never
// overwritten. Sends nothing.
import { FieldValue, getAdminAuth, type Firestore, type DocumentReference } from "@/lib/firebase-admin";
import type { PayerDetails } from "@/lib/open-pay";

export async function attachPayerAccount(db: Firestore, pkgRef: DocumentReference, payer: PayerDetails): Promise<string> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("auth unavailable");
  const existing = await auth.getUserByEmail(payer.email);
  const uid = existing ? existing.uid : (await auth.createUser({ email: payer.email, displayName: payer.name })).uid;

  const ref = db.collection("patients").doc(uid);
  if (!(await ref.get()).exists) {
    await ref.set({
      uid,
      email: payer.email,
      displayName: payer.name,
      photoUrl: "",
      authProvider: "admin",
      phoneNumber: payer.phone,
      createdByAdmin: true,
      managedByPhysio: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await pkgRef.update({
    ownerUid: uid,
    patientId: uid,
    patientName: payer.name,
    email: payer.email,
    notes: [`Phone: ${payer.phone}`, payer.address && `Address: ${payer.address}`].filter(Boolean).join(". "),
  });
  return uid;
}
