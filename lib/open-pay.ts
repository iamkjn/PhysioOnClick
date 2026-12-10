// A pay link made before we know who the patient is: the payer types their own
// details on /pay/{token}, and their account is created once they have paid.
import { validateEmail } from "@/lib/validation";
import { formatPersonName } from "@/lib/name-format";

export type PayerDetails = { name: string; email: string; phone: string; address: string };

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function parsePayerDetails(
  body: Record<string, unknown>,
  visitType: "home" | "video",
): { details: PayerDetails } | { error: string } {
  const name = formatPersonName(clean(body.name, 120), "");
  const email = clean(body.email, 200).toLowerCase();
  const phone = clean(body.phone, 30);
  const address = clean(body.address, 200);
  if (name.length < 2) return { error: "Enter your full name." };
  if (!email || validateEmail(email) !== null) return { error: "Enter a valid email address." };
  if (phone.replace(/\D/g, "").length < 10) return { error: "Enter your phone number." };
  if (visitType === "home" && address.length < 6) return { error: "Enter the address for your home visit, with postcode." };
  return { details: { name, email, phone, address } };
}
