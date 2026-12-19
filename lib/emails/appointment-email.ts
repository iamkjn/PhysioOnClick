import { renderEmailLayout, toPlainText } from "@/lib/emails/email-layout";
import { formatPersonName } from "@/lib/name-format";
import { founder, invoiceIssuer } from "@/lib/site-data";

/** The practice's own "your appointment is arranged" email, sent alongside the
 * calendar invite. Design approved by the owner 2026-12-19. */
export type AppointmentEmailInput = {
  to: string;
  patientName: string;
  serviceLabel: string;
  startISO: string;
  durationMinutes: number;
  visitType: "video" | "home";
  homeVisitAddress?: string;
  meetUrl?: string;
  /** Whole session price, e.g. "£50". */
  price: string;
  paid: boolean;
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildAppointmentEmail(input: AppointmentEmailInput) {
  const name = formatPersonName(input.patientName, "") || "there";
  const start = new Date(input.startISO);
  const zone = { timeZone: "Europe/London" } as const;
  const date = start.toLocaleDateString("en-GB", { ...zone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = start.toLocaleTimeString("en-GB", { ...zone, hour: "2-digit", minute: "2-digit" });
  const home = input.visitType === "home";
  const kind = home ? "home visit" : "video appointment";
  const subject = `Your ${kind} is arranged: ${date} at ${time}`;

  const rows: [string, string][] = [
    ["Patient", name],
    ["Physiotherapist", founder.name],
    ["Appointment", input.serviceLabel],
    ["Date", date],
    ["Time", `${time} (UK time), about ${input.durationMinutes} minutes`],
    ["Where", home ? input.homeVisitAddress || "Your home" : "Online, by Google Meet"],
    ["Fee", !input.price ? "Included in your package" : input.paid ? `${input.price}, paid. Thank you.` : `${input.price}, payable after your session (cash or secure link)`],
  ];
  const steps = home
    ? ["Wear loose, comfortable clothing.", "Clear a little space where you can sit, stand and take a few steps.", "Have your medication list and any hospital or scan letters to hand."]
    : ["Join from a quiet, well-lit room with space to move.", "Wear loose, comfortable clothing.", "Open the link a few minutes early to check your camera and sound."];
  const intro = `PhysioOnClick has arranged your ${kind} with ${founder.name}, Physiotherapist.`;
  const change = "Need to change or cancel? Please reply to this email or call us at least 24 hours before.";

  const bodyHtml = `
    <p style="margin:0 0 16px;">Dear ${escapeHtml(name)},</p>
    <p style="margin:0 0 20px;">${escapeHtml(intro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px; background:#F7F4ED; border-radius:12px;">
      <tr><td style="padding:14px 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${rows
            .map(
              ([label, value]) =>
                `<tr><td style="padding:6px 12px 6px 0; font-size:13px; color:#5B7184; vertical-align:top; width:118px;">${label}</td><td style="padding:6px 0; font-size:14px; font-weight:600;">${escapeHtml(value)}</td></tr>`,
            )
            .join("")}
        </table>
      </td></tr>
    </table>
    ${
      !home && input.meetUrl
        ? `<p style="margin:0 0 22px;"><a href="${escapeHtml(input.meetUrl)}" style="display:inline-block; background:#0A77A8; color:#ffffff; text-decoration:none; padding:13px 26px; border-radius:8px; font-weight:700;">Join your video appointment</a></p>`
        : ""
    }
    <p style="margin:0 0 8px; font-weight:700;">Before your appointment</p>
    <ul style="margin:0 0 20px; padding-left:20px;">${steps.map((step) => `<li style="margin:0 0 6px;">${step}</li>`).join("")}</ul>
    <p style="margin:0 0 20px;">${change}</p>
    <p style="margin:0;">Kind regards,<br /><strong>${escapeHtml(founder.name)}</strong><br />PhysioOnClick</p>`;

  const text = toPlainText(
    [
      `Dear ${name},`,
      intro,
      rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
      ...(!home && input.meetUrl ? [`Join your video appointment: ${input.meetUrl}`] : []),
      `Before your appointment\n${steps.map((step) => `- ${step}`).join("\n")}`,
      change,
      `Kind regards,\n${founder.name}\nPhysioOnClick`,
    ].join("\n\n"),
  );

  return { subject, html: renderEmailLayout({ preheader: `${date} at ${time} with ${founder.name}`, bodyHtml }), text };
}

/** Best effort: a booking never fails because its email did. */
export async function sendAppointmentEmail(input: AppointmentEmailInput): Promise<{ sent: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log("[appointment-email] RESEND_API_KEY unset; skipping");
    return { sent: false };
  }
  const { subject, html, text } = buildAppointmentEmail(input);
  const owners = (process.env.PAYMENT_NOTIFY_EMAIL ?? "").split(",").map((a) => a.trim()).filter(Boolean);
  const post = (to: string[], line: string) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.ENQUIRY_EMAIL_FROM || "PhysioOnClick <onboarding@resend.dev>",
        to,
        reply_to: invoiceIssuer.contactEmail,
        subject: line,
        html,
        text,
      }),
    });
  try {
    const response = await post([input.to], subject);
    // The owner's alert is the same email, so they see exactly what the patient got.
    if (owners.length) await post(owners, `New booking: ${input.patientName} - ${subject}`).catch(() => {});
    if (!response.ok) console.error("[appointment-email] Resend error", response.status);
    return { sent: response.ok };
  } catch (error) {
    console.error("[appointment-email] send failed", error);
    return { sent: false };
  }
}
