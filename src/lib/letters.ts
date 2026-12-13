import type { PaRequest, Settings, TemplateId } from "../types";
import { formatDateOnlyLong, formatDateTimeLong, formatDayLong } from "./dates";
import { OUTCOME_LABEL, PLAN_LABEL, REQUEST_LABEL, urgencyLabel } from "./labels";

export const TEMPLATE_META: { id: TemplateId; name: string; description: string }[] = [
  {
    id: "supporting",
    name: "Prescriber supporting statement",
    description: "Letter of medical necessity for a coverage determination or any exception.",
  },
  {
    id: "exception",
    name: "Formulary or tiering exception",
    description: "Prescriber statement that alternatives would be less effective or harmful.",
  },
  {
    id: "appeal",
    name: "Redetermination / appeal",
    description: "Asks the plan to overturn a denial at the redetermination step.",
  },
];

const SUPPORTING_TEMPLATE = `{{today}}

Coverage Determinations
{{planName}}
{{planType}}

Re: {{patientRef}}
Case: {{caseNumber}}
Request: {{requestType}} ({{urgency}})

Prescriber: {{prescriber}}
NPI: {{prescriberNpi}}
Pharmacy: {{pharmacy}}

Requested product
{{productLine}}
Quantity: {{quantity}}
Days' supply: {{daysSupply}}
NDC: {{ndc}}

Diagnosis
{{diagnosisCode}} — {{diagnosis}}

To whom it may concern:

I am the treating prescriber for the enrollee referenced above. I support coverage of the requested product. This is a {{urgency}} {{requestType}}.

{{expeditedStatement}}

Clinical rationale
{{clinicalNotes}}

Medications tried, or not clinically appropriate
{{triedMedications}}

Allergies and intolerances
{{allergies}}

Labs and objective findings
{{labs}}

Formulary alternatives considered
{{alternatives}}

Request received by the plan: {{receivedDate}}
Prescriber supporting statement received by the plan: {{supportingStatementDate}}

Please approve {{productLine}} for the quantity and days' supply requested. I am available for peer-to-peer review if plan criteria are not met by this statement.

Sincerely,

{{prescriber}}
NPI: {{prescriberNpi}}

—
Draft prepared in RxAuthly on {{today}} for staff review. It has not been sent. It is not a CMS model form. Review, edit, and sign it before use. Do not add a full name, member ID, or other direct identifier. General CMS clocks, which staff must verify: a standard Part D coverage determination is 72 hours from receipt and 24 hours if expedited. An exception clock generally starts when the plan receives the prescriber's supporting statement.`;

const EXCEPTION_TEMPLATE = `{{today}}

Exception request — {{requestType}}
{{planName}}
{{planType}}

Enrollee reference: {{patientRef}}
Case: {{caseNumber}}
Prescriber: {{prescriber}}
NPI: {{prescriberNpi}}

Please accept this prescriber supporting statement for:

{{productLine}}
Quantity {{quantity}} for {{daysSupply}} days
NDC: {{ndc}}
Diagnosis: {{diagnosisCode}} — {{diagnosis}}

Attestation
I attest that each formulary or preferred alternative listed below would be less effective or harmful for this enrollee than the requested drug. The standard this statement addresses is that the alternative would not be as effective, or would have adverse effects. For a tiering exception, the same is true of the lower-tier alternatives.

{{expeditedStatement}}

{{?stepRequirement}}
Plan step requirement
{{stepRequirement}}

{{/stepRequirement}}
{{?planLimit}}
Plan quantity limit
{{planLimit}}

{{/planLimit}}
{{?hasTier}}
Tier
Current tier: {{currentTier}}
Requested tier: {{requestedTier}}

{{/hasTier}}
Alternatives the plan suggested
{{alternatives}}

Medications tried, or not clinically appropriate
{{triedMedications}}

Allergies and intolerances
{{allergies}}

Objective findings
{{labs}}

Additional clinical detail
{{clinicalNotes}}

This statement is what lets a Part D plan start an exception timeframe. Under the general CMS rule, the decision is due 72 hours after the plan receives the prescriber's supporting statement, or 24 hours if the request is expedited. Those are planning figures. Verify them with the plan.

Supporting statement received: {{supportingStatementDate}}
Original request received: {{receivedDate}}

Sincerely,

{{prescriber}}
NPI: {{prescriberNpi}}

—
Draft prepared in RxAuthly. Not sent. Not a CMS form. Review, edit, and sign before use. Initials or internal refs only.`;

const APPEAL_TEMPLATE = `{{today}}

Request for redetermination
{{planName}}
{{planType}}

Enrollee reference: {{patientRef}}
Case: {{caseNumber}}
Denial notice date: {{denialNoticeDate}}
Prescriber: {{prescriber}}
NPI: {{prescriberNpi}}
Pharmacy: {{pharmacy}}

Re: {{productLine}}
{{requestType}} — {{urgency}}
Quantity {{quantity}} / {{daysSupply}} days
NDC: {{ndc}}
Diagnosis: {{diagnosisCode}} — {{diagnosis}}

I request a redetermination of the adverse coverage determination for the drug above. The denial notice is dated {{denialNoticeDate}}. A Part D redetermination request is generally due within 65 calendar days of the denial notice. Verify the last day printed on the notice before you rely on it.

{{expeditedStatement}}

Why the denial should be overturned
{{clinicalNotes}}

{{?stepRequirement}}
Plan step requirement
{{stepRequirement}}

{{/stepRequirement}}
{{?planLimit}}
Plan quantity limit
{{planLimit}}

{{/planLimit}}
{{?hasTier}}
Tier request
Current tier: {{currentTier}}
Requested tier: {{requestedTier}}

{{/hasTier}}
Medications tried, or not clinically appropriate
{{triedMedications}}

Alternatives the plan suggested, and whether they were tried
{{alternatives}}

Allergies and intolerances
{{allergies}}

Labs and objective findings
{{labs}}

Please issue a written redetermination. A standard Part D plan redetermination is generally due 7 calendar days after the plan receives the request. An expedited plan redetermination is generally due in 72 hours. That 72-hour redetermination clock is not the 24-hour expedited coverage-determination clock. If the plan upholds the denial, Independent Review Entity timeframes are a later step and are not part of this letter.

Redetermination request received by the plan: {{redeterminationDate}}

Sincerely,

{{prescriber}}
NPI: {{prescriberNpi}}

—
Draft prepared in RxAuthly on {{today}}. It has not been filed with the plan. Review, edit, and sign before submission. General CMS timeframes only — verify. RxAuthly is a local workflow aid, not a HIPAA-covered system.`;

export function defaultTemplates(): Settings["templates"] {
  return {
    supporting: SUPPORTING_TEMPLATE,
    exception: EXCEPTION_TEMPLATE,
    appeal: APPEAL_TEMPLATE,
  };
}

export function suggestedTemplate(request: PaRequest): TemplateId {
  if (request.status === "denied" || request.status === "redetermination" || request.status === "approved-on-appeal") {
    return "appeal";
  }
  if (request.requestType === "formulary-exception" || request.requestType === "tiering-exception") {
    return "exception";
  }
  return "supporting";
}

function recorded(value: string, formatter?: (value: string) => string): string {
  const trimmed = value.trim();
  if (!trimmed) return "Not recorded";
  return formatter ? formatter(trimmed) : trimmed;
}

export function productLine(request: PaRequest): string {
  const line = [request.drugName, request.strength, request.dosageForm].map((part) => part.trim()).filter(Boolean).join(" ");
  return line || "Not recorded";
}

export function formatTried(request: PaRequest): string {
  if (!request.triedMedications.length) return "None recorded.";
  return request.triedMedications
    .map((item) => {
      const dates = [item.startDate, item.endDate].filter(Boolean).join(" to ");
      const when = [dates, item.duration].filter(Boolean).join("; ");
      const head = when ? `${item.name} (${when})` : item.name;
      const outcome = OUTCOME_LABEL[item.outcome];
      return item.detail ? `• ${head} — ${outcome}. ${item.detail}` : `• ${head} — ${outcome}.`;
    })
    .join("\n");
}

export function formatAlternatives(request: PaRequest): string {
  if (!request.alternatives.length) return "None recorded.";
  return request.alternatives
    .map((item) => {
      const tried = item.tried ? "tried" : "not tried";
      return item.notes ? `• ${item.name} — ${tried}. ${item.notes}` : `• ${item.name} — ${tried}.`;
    })
    .join("\n");
}

export function tokenMap(request: PaRequest, now: Date): Record<string, string> {
  const expedited =
    request.urgency === "expedited"
      ? "I request an expedited decision. Applying the standard timeframe may seriously jeopardize the life or health of this enrollee, or the enrollee's ability to regain maximum function."
      : "This is a standard request.";
  return {
    today: formatDayLong(now),
    patientRef: recorded(request.patientRef),
    caseNumber: recorded(request.caseNumber),
    planName: recorded(request.planName),
    planType: PLAN_LABEL[request.planType],
    prescriber: recorded(request.prescriber),
    prescriberNpi: recorded(request.prescriberNpi),
    pharmacy: recorded(request.pharmacy),
    drugName: recorded(request.drugName),
    strength: recorded(request.strength),
    dosageForm: recorded(request.dosageForm),
    quantity: recorded(request.quantity),
    daysSupply: recorded(request.daysSupply),
    ndc: recorded(request.ndc),
    productLine: productLine(request),
    requestType: REQUEST_LABEL[request.requestType],
    urgency: urgencyLabel(request.urgency),
    expeditedStatement: expedited,
    diagnosisCode: recorded(request.diagnosisCode),
    diagnosis: recorded(request.diagnosis),
    clinicalNotes: recorded(request.clinicalNotes),
    triedMedications: formatTried(request),
    alternatives: formatAlternatives(request),
    allergies: recorded(request.allergies),
    labs: recorded(request.labs),
    stepRequirement: recorded(request.stepRequirement),
    planLimit: recorded(request.planLimit),
    currentTier: recorded(request.currentTier),
    requestedTier: recorded(request.requestedTier),
    hasTier: request.currentTier.trim() || request.requestedTier.trim() ? "yes" : "",
    receivedDate: recorded(request.receivedAt, formatDateTimeLong),
    supportingStatementDate: recorded(request.supportingStatementAt, formatDateTimeLong),
    denialNoticeDate: recorded(request.denialNoticeDate, formatDateOnlyLong),
    redeterminationDate: recorded(request.redeterminationRequestedAt, formatDateTimeLong),
    approvalExpires: recorded(request.approvalExpires, formatDateOnlyLong),
  };
}

export const LETTER_TOKENS: { token: string; description: string }[] = [
  { token: "{{today}}", description: "Date the letter is generated" },
  { token: "{{patientRef}}", description: "Initials or internal ref" },
  { token: "{{caseNumber}}", description: "Plan case number" },
  { token: "{{planName}}", description: "Plan name" },
  { token: "{{planType}}", description: "Part D, MA-PD, commercial, or Medicaid" },
  { token: "{{prescriber}}", description: "Prescriber" },
  { token: "{{prescriberNpi}}", description: "Prescriber NPI" },
  { token: "{{pharmacy}}", description: "Pharmacy" },
  { token: "{{productLine}}", description: "Drug, strength, and dosage form" },
  { token: "{{drugName}}", description: "Drug name" },
  { token: "{{strength}}", description: "Strength" },
  { token: "{{dosageForm}}", description: "Dosage form" },
  { token: "{{quantity}}", description: "Quantity" },
  { token: "{{daysSupply}}", description: "Days' supply" },
  { token: "{{ndc}}", description: "NDC" },
  { token: "{{requestType}}", description: "Request type" },
  { token: "{{urgency}}", description: "Standard or expedited" },
  { token: "{{expeditedStatement}}", description: "Jeopardy sentence, or a line that the request is standard" },
  { token: "{{diagnosisCode}}", description: "ICD-10-CM code" },
  { token: "{{diagnosis}}", description: "Diagnosis text" },
  { token: "{{clinicalNotes}}", description: "Clinical rationale" },
  { token: "{{triedMedications}}", description: "Tried-and-failed list with outcomes" },
  { token: "{{alternatives}}", description: "Plan alternatives and whether each was tried" },
  { token: "{{allergies}}", description: "Allergies" },
  { token: "{{labs}}", description: "Labs and findings" },
  { token: "{{stepRequirement}}", description: "Plan step-therapy requirement" },
  { token: "{{planLimit}}", description: "Plan quantity limit" },
  { token: "{{currentTier}}", description: "Current formulary tier" },
  { token: "{{requestedTier}}", description: "Requested tier" },
  { token: "{{receivedDate}}", description: "When the plan received the request" },
  { token: "{{supportingStatementDate}}", description: "When the plan received the supporting statement" },
  { token: "{{denialNoticeDate}}", description: "Denial notice date" },
  { token: "{{redeterminationDate}}", description: "When the plan received the redetermination" },
  { token: "{{approvalExpires}}", description: "Approval expiration" },
];

export function fillTemplate(template: string, request: PaRequest, now: Date): string {
  const map = tokenMap(request, now);
  const conditional = template.replace(/\{\{\?([a-zA-Z0-9]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_full, key: string, block: string) => {
    const value = map[key];
    if (!value || value === "Not recorded" || value === "None recorded.") return "";
    return block;
  });
  return conditional.replace(/\{\{\s*([a-zA-Z0-9]+)\s*\}\}/g, (full, key: string) => (key in map ? map[key] : full));
}

export function templateOrDefault(settings: Settings, id: TemplateId): string {
  const value = settings.templates[id];
  if (typeof value === "string" && value.trim()) return value;
  return defaultTemplates()[id];
}

