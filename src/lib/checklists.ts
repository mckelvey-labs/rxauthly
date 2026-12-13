import type { PaRequest, RequestType, Urgency } from "../types";

export interface ChecklistItem {
  id: string;
  label: string;
  hint: string;
}

const EXPEDITED: ChecklistItem = {
  id: "expedited-jeopardy",
  label: "Expedited support is documented",
  hint: "State that the standard clock would seriously jeopardize life, health, or the ability to regain maximum function. The prescriber should support an expedited request.",
};

function withExpedited(items: ChecklistItem[], urgency: Urgency): ChecklistItem[] {
  return urgency === "expedited" ? [...items, EXPEDITED] : items;
}

export function checklistFor(type: RequestType, urgency: Urgency): ChecklistItem[] {
  const identity: ChecklistItem[] = [
    {
      id: "patient-ref",
      label: "Initials or internal ref only",
      hint: "No full name, member ID, MBI, SSN, address, or date of birth in this tool.",
    },
    {
      id: "product",
      label: "Drug, strength, form, quantity, and days' supply",
      hint: "Match what the pharmacy will bill.",
    },
  ];

  const people: ChecklistItem[] = [
    {
      id: "prescriber",
      label: "Prescriber name, and NPI if you have it",
      hint: "Use the prescriber who will sign the supporting statement.",
    },
    {
      id: "pharmacy",
      label: "Dispensing pharmacy",
      hint: "Retail, specialty, or mail. Useful when you call for a reject.",
    },
  ];

  const diagnosis: ChecklistItem = {
    id: "diagnosis",
    label: "ICD-10 diagnosis that supports the requested use",
    hint: "The indication should match labeling or a compendium the plan accepts.",
  };

  const statementWhy: ChecklistItem = {
    id: "statement-why",
    label: "Prescriber supporting statement is on file",
    hint: "For an exception, it should say why each relevant alternative would be less effective or would have adverse effects for this enrollee.",
  };

  const statementReceived: ChecklistItem = {
    id: "statement-received",
    label: "Time the plan received the supporting statement",
    hint: "The Part D exception clock generally starts then, not when the office opened the file.",
  };

  if (type === "prior-auth") {
    return withExpedited(
      [
        ...identity,
        {
          id: "ndc",
          label: "NDC, if the plan asked for it",
          hint: "Optional. 10-digit labeler form or 11-digit billing form.",
        },
        ...people,
        diagnosis,
        {
          id: "rationale",
          label: "Clinical reason this drug and dose are needed",
          hint: "Chart language the plan can match to its criteria.",
        },
        {
          id: "labs",
          label: "Labs or chart notes the plan is likely to request",
          hint: "Examples: A1c, eGFR, ANC, C-reactive protein — only what this case actually needs.",
        },
      ],
      urgency,
    );
  }

  if (type === "formulary-exception") {
    return withExpedited(
      [
        ...identity,
        ...people,
        diagnosis,
        {
          ...statementWhy,
          hint: "Name each formulary alternative and why it would be less effective or would cause harm for this enrollee. A blanket 'patient prefers brand' statement is not enough.",
        },
        {
          id: "alternatives",
          label: "Formulary alternatives the plan suggested, by name",
          hint: "Record what the plan listed, and whether each was tried.",
        },
        {
          id: "tried",
          label: "Tried-and-failed history, or why a drug was not tried",
          hint: "Include dates, duration, and outcome: ineffective, adverse effect, or contraindicated.",
        },
        {
          id: "allergies",
          label: "Allergies and prior adverse effects",
          hint: "Tie them to the alternatives when that is the reason.",
        },
        {
          id: "labs",
          label: "Objective findings",
          hint: "Labs or chart facts that show the requested drug is the appropriate next step.",
        },
        statementReceived,
      ],
      urgency,
    );
  }

  if (type === "tiering-exception") {
    return withExpedited(
      [
        ...identity,
        {
          id: "prescriber",
          label: "Prescriber who will sign the tiering statement",
          hint: "Tiering exceptions need a prescriber supporting statement.",
        },
        diagnosis,
        {
          id: "tier-request",
          label: "Current tier and the lower tier requested",
          hint: "Use the tier names from the plan's formulary.",
        },
        {
          ...statementWhy,
          hint: "State that the preferred or lower-tier alternatives would not be as effective, or would have adverse effects, for this enrollee.",
        },
        {
          id: "alternatives",
          label: "Lower-tier alternatives, and whether each was tried",
          hint: "Record the plan's preferred drugs, not only the drug you want covered.",
        },
        {
          id: "tried",
          label: "Outcome of each preferred drug that was tried",
          hint: "Dates, duration, and ineffective / adverse effect / contraindicated.",
        },
        statementReceived,
      ],
      urgency,
    );
  }

  if (type === "step-therapy-exception") {
    return withExpedited(
      [
        ...identity,
        ...people,
        diagnosis,
        {
          id: "step-prereq",
          label: "The plan's required step drugs, if known",
          hint: "Write what the reject or the criteria say must be tried first.",
        },
        {
          id: "tried",
          label: "Each prerequisite tried, with dates, duration, and outcome",
          hint: "Outcomes are ineffective, adverse effect, or contraindicated.",
        },
        {
          id: "not-tried",
          label: "Any prerequisite not tried, and the clinical reason",
          hint: "Contraindication, allergy, or likely harm belongs here. Do not leave a step drug silent.",
        },
        statementWhy,
        {
          id: "allergies",
          label: "Allergies that rule out a step drug",
          hint: "Name the drug and the reaction.",
        },
        statementReceived,
      ],
      urgency,
    );
  }

  return withExpedited(
    [
      ...identity,
      diagnosis,
      {
        id: "quantity-compare",
        label: "Plan limit versus the quantity and days' supply requested",
        hint: "Write both numbers so the reviewer can see the gap.",
      },
      {
        id: "dose-math",
        label: "Dose math the plan can follow",
        hint: "Units per day times days, or why one package does not cover the directions.",
      },
      {
        ...statementWhy,
        hint: "Explain why the limit is not clinically enough. Lost-medication stories should match the pharmacy record.",
      },
      {
        id: "labs",
        label: "Labs, weight, or renal function if the dose depends on them",
        hint: "Include only facts that justify the higher quantity.",
      },
      {
        id: "prescriber",
        label: "Prescriber supporting the higher quantity",
        hint: "Quantity-limit exceptions are exception requests and need prescriber support.",
      },
      statementReceived,
    ],
    urgency,
  );
}

export function itemOnFile(request: PaRequest, itemId: string): boolean {
  const has = (value: string) => value.trim().length > 0;
  switch (itemId) {
    case "patient-ref":
      return has(request.patientRef);
    case "product":
      return [request.drugName, request.strength, request.dosageForm, request.quantity, request.daysSupply].every(has);
    case "ndc":
      return has(request.ndc);
    case "prescriber":
      return has(request.prescriber);
    case "pharmacy":
      return has(request.pharmacy);
    case "diagnosis":
      return has(request.diagnosisCode) && has(request.diagnosis);
    case "rationale":
      return has(request.clinicalNotes);
    case "dose-math":
      return has(request.clinicalNotes) && has(request.quantity) && has(request.daysSupply);
    case "labs":
      return has(request.labs);
    case "allergies":
      return has(request.allergies);
    case "tried":
      return request.triedMedications.length > 0;
    case "alternatives":
      return request.alternatives.length > 0;
    case "statement-received":
      return has(request.supportingStatementAt);
    case "tier-request":
      return has(request.currentTier) && has(request.requestedTier);
    case "quantity-compare":
      return has(request.planLimit) && has(request.quantity) && has(request.daysSupply);
    case "step-prereq":
      return has(request.stepRequirement);
    case "not-tried":
      return request.alternatives.some((item) => !item.tried && item.notes.trim().length > 0) || request.triedMedications.some((item) => item.outcome === "contraindicated");
    default:
      return false;
  }
}
