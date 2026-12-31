import type { Doctor } from "./model";
import { invoiceIssuer } from "../../../lib/site-data";

export const version = "Scotland · UK online practice · draft 1.0";
export function contract(d: Doctor) {
  const a = d.application;
  const fee = (d.rate / 100).toFixed(2);
  return [
    [
      "1. Parties and notices",
      `The Practice is ${invoiceIssuer.legalName} trading as PhysioOnClick, ${invoiceIssuer.addressLines.join(", ")}, ${invoiceIssuer.contactEmail}. The Practitioner is ${d.name}, a self-employed individual practising from ${a?.base || "[UK nation]"}, with business address ${a?.address || "[address]"}, email ${a?.email || "[email]"} and HCPC registration ${a?.hcpc || "[number]"}. Each acts on their own account. This agreement is for direct engagements with individuals. A company or agency requires separate terms.`,
    ],
    [
      "2. Commencement and documents",
      "The agreement starts on the date of the last signature and continues until ended under clause 21. Clinical work may begin only after written clearance under clause 4. The portal terms and onboarding declaration of the same version form part of this agreement. Mandatory law prevails, followed by a signed variation, this agreement, the portal terms and the declaration. A separate signed data agreement prevails on data processing.",
    ],
    [
      "3. Services and territory",
      `The Practitioner offers ${d.specialty} by secure video to patients physically in Scotland, England, Wales or Northern Ireland, from an approved UK location. Services include assessment, advice, rehabilitation planning, follow-up, records, referral and discharge within competence. The default scope is adults aged 18 and over. Children, other specialist pathways, home visits and overseas work require separate written authorisation and appropriate checks. Neither party may represent that every location or patient group is automatically cleared.`,
    ],
    [
      "4. Conditions before allocation",
      "The Practice will record the permitted working locations, patient nations, groups, scope, review dates and local referral contacts. It will verify identity, eligibility to undertake self-employed work, current HCPC registration and restrictions, qualifications, references, competence, indemnity and required training. Both parties will check applicable provider registration and safeguarding obligations for each location. The Practice will confirm in writing which referrals are authorised and withhold any others. Repeat this assessment before changing base, scope or territory.",
    ],
    [
      "5. Independent practice",
      "The Practice need not offer work. The Practitioner sets availability, may decline new referrals without penalty and may work for others subject to confidentiality and conflicts. No minimum hours, earnings or exclusivity are promised. Once a booking is accepted, the Practitioner must attend or arrange safe cover or handover. The Practitioner controls clinical judgement and methods subject to applicable law, professional standards and agreed safety procedures. Neither party may bind the other or create a partnership.",
    ],
    [
      "6. Tax and status",
      "The parties intend a contract for services and will review the actual arrangements before work and when they change. The Practitioner maintains business records and accounts for tax, National Insurance and VAT for which responsible. The Practice will make deductions where legally required and explain them. Each party remains responsible for its own obligations. No statutory rights are excluded. If the facts indicate worker or employment status, the parties will address the applicable rights and payment arrangements promptly.",
    ],
    [
      "7. Equipment and cover",
      "The Practitioner supplies and maintains a private workspace, suitable insured equipment, secure connectivity and professional development at their expense. A proposed substitute must meet the same objective clinical, vetting, data and insurance requirements, receive written clearance and individual access, and be acceptable to the patient. The Practice may refuse on reasonable safety, continuity, contractual or regulatory grounds. The Practitioner arranges and pays any approved substitute and remains responsible for the contracted service. Never share credentials.",
    ],
    [
      "8. Practice obligations",
      "The Practice will manage referrals, agreed bookings, patient-facing prices, collections and receipts. It will provide relevant available information, approved systems, induction, accessible escalation contacts, complaints procedures and continuity arrangements. It will communicate changes promptly and maintain appropriate cover for its own operations. Each party will tell the other promptly of circumstances affecting care.",
    ],
    [
      "9. Clinical duties",
      "Maintain registration and practise within the current HCPC conduct and proficiency standards. Record the assessment, clinical reasoning, alternatives, agreed goals, risks, advice, safety-netting and review plan promptly. Respect dignity, equality, communication needs and patient choice. Identify conflicts, avoid inappropriate relationships, disclose relevant interests and accept no inducements. Undertake appropriate continuing professional development and cooperate with proportionate audit.",
    ],
    [
      "10. Video consultations",
      "At each contact confirm identities, current physical location, callback details, privacy and local emergency route. Assess suitability, capacity and authority to consent under the applicable law. Explain remote limitations, any third-party participation and alternatives. Obtain and document valid consent and respect withdrawal. Pause unsafe consultations, arrange appropriate local escalation or in-person assessment, and record failed connections and follow-up. Do not record sessions without separate authority, an appropriate legal basis and informed permission.",
    ],
    [
      "11. Safeguarding and incidents",
      "Use the applicable safeguarding pathway for the work and patient locations. The Practice will assess Scottish PVG membership, DBS eligibility in England and Wales and AccessNI requirements in Northern Ireland, including relevant barred lists. Cooperate with lawful checks and renewals. Protect people at immediate risk, contact local emergency services where necessary, escalate concerns promptly to the safeguarding lead and relevant authorities, and record action. Report incidents and complaints to the Practice without delay, cooperate with investigations and meet applicable candour and reporting duties. Internal reporting must never delay urgent or statutory action.",
    ],
    [
      "12. Fees and cancellations",
      `The Practice pays £${fee} per completed consultation, including associated notes, routine care planning and handover. Agree appointment duration before acceptance. A clinical assessment ending in appropriate onward referral counts as completed. No fee is due for a no-show, cancellation or failed connection without substantive care unless agreed in writing before booking. No extra charges or expenses apply without prior written approval. Fees exclude VAT where lawfully chargeable. Patient non-payment or a discretionary refund does not itself cancel an earned fee. No double billing or direct collection from Practice patients.`,
    ],
    [
      "13. Weekly invoices",
      "Each Monday submit one numbered invoice to PhysioOnClick for the preceding Monday to Sunday in Europe/London time, if work is billable. Include business names and addresses, invoice date, service dates, unique visit references, quantities, agreed rates, approved expenses, net amount, any required VAT particulars and total in GBP. Exclude patient names, diagnoses and notes. Send through the approved portal. Correct omissions by a linked adjustment without duplicating visits. Late submission alone does not forfeit earned fees.",
    ],
    [
      "14. Payment and disputes",
      "Pay undisputed amounts by bank transfer to independently verified details within 14 calendar days after receiving a valid invoice. Give itemised reasons for any query within five working days where practicable. Pay undisputed items on time. Cooperate to resolve differences promptly and pay agreed balances within seven calendar days of resolution or the original due date, whichever is later. Preserve any applicable statutory late-payment rights. Changes to fees apply prospectively by written agreement.",
    ],
    [
      "15. Confidentiality and records",
      "Use confidential information only to perform the agreement and share the minimum necessary with authorised recipients. Exceptions cover lawful disclosures, protected disclosures, safeguarding, regulators, professional advisers under confidentiality and information lawfully public. Enter accurate, attributable, dated notes in the approved system and retain the original when correcting errors. Follow the agreed retention schedule and legal holds. No private patient lists, marketing reuse or unauthorised copies. Provide access needed for lawful continuity, audit or defence through an authorised process.",
    ],
    [
      "16. Data responsibilities",
      "Comply with UK GDPR, the Data Protection Act 2018 and applicable confidentiality obligations as amended. Before access document the actual roles for each purpose, lawful bases, conditions for health and criminal record information, privacy notices, retention and rights handling. Where required, execute controller sharing arrangements, joint-controller arrangements or binding Article 28 processing terms before processing. No unapproved subprocessing, overseas access, transfers or third-party AI services. Nothing here alone authorises a transfer or replaces a required data agreement.",
    ],
    [
      "17. Security and response",
      "Use individual accounts, multifactor authentication, supported encrypted devices, private networks and approved channels. Report suspected loss, disclosure or compromise to the Practice immediately, preserve evidence and assist containment, assessment and notifications. Forward rights requests promptly. Each party remains responsible for its own legal deadlines. Follow the outage plan and reconcile records on restoration.",
    ],
    [
      "18. Insurance and responsibility",
      "Maintain appropriate professional indemnity covering self-employed remote care, authorised territories, patient groups and any substitute arrangements. Provide evidence before work and on renewal, and maintain appropriate run-off protection for claims-made cover. Immediately disclose relevant restrictions, lapses or investigations affecting safe work. Pause affected services. Each party is responsible for losses caused by its own breach or negligence under applicable law. Neither excludes liability for death or personal injury caused by negligence, fraud or anything that cannot lawfully be excluded.",
    ],
    [
      "19. Materials and publicity",
      "Each party keeps its existing intellectual property. The Practitioner grants the Practice a continuing, non-exclusive, royalty-free licence to use practitioner-created care materials for agreed patient care, continuity, audit and legal obligations, subject to third-party rights and confidentiality. Obtain permission before using third-party content. Neither party may use the other’s name, image, marks or testimonials in marketing without written permission.",
    ],
    [
      "20. Suspension and interruption",
      "Either party may pause unsafe work immediately. The Practice may restrict access proportionately for a credible safety, registration, data or legal concern. Give reasons where lawful, allow a response, review promptly and restore access when safe. If circumstances beyond reasonable control interrupt work, notify the other party promptly, mitigate harm and arrange continuity. Fees already earned remain payable.",
    ],
    [
      "21. Termination and handover",
      "Either party may end this agreement on 28 calendar days’ written notice. Either may terminate immediately by written notice for an irremediable material breach, fraud, serious safety risk or inability lawfully to continue, or if a remediable material breach remains unresolved 10 working days after written notice. On exit, coordinate patient communication, transfer outstanding actions safely, complete records, submit final invoices and return property. Revoke access and securely return or delete data except where lawful retention is required. Accrued rights, payment, confidentiality, record duties, licences, liability and dispute provisions survive as appropriate.",
    ],
    [
      "22. Notices and disputes",
      "Send formal notices to the email addresses in clause 1 and retain proof of delivery. A notice is received on acknowledgement or the next working day after successful delivery without a failure message. Working days are Monday to Friday excluding Scottish bank holidays. Notify changes promptly. Escalate disputes to the parties for discussion within 10 working days, then consider independent mediation. This does not restrict urgent relief, regulatory reporting, protected disclosures or statutory time limits.",
    ],
    [
      "23. General and Scots law",
      "This agreement and its incorporated documents form the entire agreement on these services. Neither party may transfer it without written consent, subject to clause 7. Changes require written agreement by both parties. Failure to enforce a right does not waive it. If any provision is unenforceable the remainder continues where possible. No third-party enforcement rights are intended. Scots law governs and the Scottish courts have exclusive jurisdiction subject to mandatory law, tribunal jurisdiction and non-excludable rights in any UK nation.",
    ],
    [
      "24. Execution",
      "Each party confirms authority, has had the opportunity to take independent advice and accepts the identified version and incorporated documents. The parties may sign in counterparts using an agreed legally appropriate method. Each receives a complete copy. The demo records no binding acceptance.",
    ],
  ];
}
