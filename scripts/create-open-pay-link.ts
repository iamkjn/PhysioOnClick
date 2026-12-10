// Makes a pay link for a patient whose details we don't have yet.
// npx tsx scripts/create-open-pay-link.ts --pay=60 --list=80 [--title="Initial assessment"] [--video]
import crypto from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { FieldValue, getAdminDb } from "../lib/firebase-admin";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

async function main() {
  loadEnvConfig(process.cwd(), process.argv.includes("--dev"));
  const pay = Math.round(Number(arg("pay")) * 100);
  const list = Math.round(Number(arg("list")) * 100);
  if (!(pay > 0) || !(list >= pay)) throw new Error("Use --pay=60 --list=80");
  const db = getAdminDb();
  if (!db) throw new Error("No database credentials");
  const token = crypto.randomUUID().replace(/-/g, "");
  const pkg = await db.collection("sessionPackages").add({
    ownerUid: "", patientId: "", patientName: "", email: "",
    openDetails: true,
    title: arg("title") ?? "Initial assessment",
    visitType: process.argv.includes("--video") ? "video" : "home",
    totalSessions: 1, usedSessions: 0, remainingSessions: 1, status: "active",
    includesAssessment: true,
    startDate: "", endDate: "",
    pricePence: pay, listPricePence: list,
    manual: true,
    paymentStatus: "link-ready", paymentRequestId: token,
    bookingUids: [], createdBy: "script",
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  });
  await db.collection("paymentRequests").doc(token).set({
    packageId: pkg.id, ownerUid: "", status: "open", createdBy: "script", createdAt: FieldValue.serverTimestamp(),
  });
  const url = `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/pay/${token}`;
  await pkg.update({ paymentUrl: url });
  console.log(url);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
