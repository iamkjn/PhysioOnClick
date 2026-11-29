// The ready-written message for sending a payment link by WhatsApp. Pure.
import { formatPounds } from "@/lib/home-visit-pricing";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** wa.me link: the number's own chat when it is usable, otherwise a chat picker. */
export function whatsappShareUrl(phone: string | undefined, text: string): string {
  const raw = (phone ?? "").replace(/\(0\)/g, "").trim();
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `44${digits.slice(1)}`;
  const usable = digits.length >= 10 && digits.length <= 15;
  return `https://wa.me/${usable ? digits : ""}?text=${encodeURIComponent(text)}`;
}

export function paymentMessage(input: {
  holderName: string;
  patientName: string;
  title: string;
  amountPence: number;
  url: string;
}): string {
  const name = first(input.holderName);
  const forWhom = input.patientName && input.patientName !== input.holderName ? ` for ${input.patientName}` : "";
  return `${name ? `Hello ${name},` : "Hello,"}\n\nHere is your PhysioOnClick payment link: ${input.title}${forWhom}, ${formatPounds(input.amountPence)}.\n\n${input.url}\n\nYou can pay securely by card, Apple Pay or Google Pay, and your receipt is emailed once paid. Thank you.`;
}
