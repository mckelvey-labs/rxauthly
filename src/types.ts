export const PLAN_TYPES = ["part-d", "ma-pd", "commercial", "medicaid"] as const;
export type PlanType = (typeof PLAN_TYPES)[number];

export const REQUEST_TYPES = [
  "prior-auth",
  "formulary-exception",
  "tiering-exception",
  "step-therapy-exception",
  "quantity-limit-exception",
] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const URGENCIES = ["standard", "expedited"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const STATUSES = [
  "draft",
  "submitted",
  "pending-info",
  "approved",
  "denied",
  "redetermination",
  "approved-on-appeal",
] as const;
export type Status = (typeof STATUSES)[number];

export const TRIED_OUTCOMES = ["ineffective", "adverse-effect", "contraindicated"] as const;
export type TriedOutcome = (typeof TRIED_OUTCOMES)[number];

export const TEMPLATE_IDS = ["supporting", "exception", "appeal"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface TriedMedication {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  duration: string;
  outcome: TriedOutcome;
  detail: string;
}

export interface Alternative {
  id: string;
  name: string;
  tried: boolean;
  notes: string;
}

export interface ContactEntry {
  id: string;
  at: string;
  contact: string;
  referenceNumber: string;
  notes: string;
}

export interface Reminder {
  id: string;
  due: string;
  note: string;
  done: boolean;
}

export interface PaRequest {
  id: string;
  patientRef: string;
  caseNumber: string;
  drugName: string;
  strength: string;
  dosageForm: string;
  quantity: string;
  daysSupply: string;
  ndc: string;
  prescriber: string;
  prescriberNpi: string;
  pharmacy: string;
  planType: PlanType;
  planName: string;
  requestType: RequestType;
  urgency: Urgency;
  receivedAt: string;
  supportingStatementAt: string;
  status: Status;
  denialNoticeDate: string;
  redeterminationRequestedAt: string;
  approvalExpires: string;
  planLimit: string;
  currentTier: string;
  requestedTier: string;
  stepRequirement: string;
  diagnosisCode: string;
  diagnosis: string;
  labs: string;
  allergies: string;
  clinicalNotes: string;
  triedMedications: TriedMedication[];
  alternatives: Alternative[];
  contacts: ContactEntry[];
  reminders: Reminder[];
  checklist: Record<string, boolean>;
  createdAt: string;
  updatedAt: string;
}

export interface Timeframes {
  standardDecisionHours: number;
  expeditedDecisionHours: number;
  exceptionFromSupportingStatement: boolean;
  redeterminationFilingDays: number;
  redeterminationStandardDays: number;
  redeterminationExpeditedHours: number;
  renewalAlertDays: number;
  dueSoonHours: number;
  appealAlertDays: number;
}

export interface LetterTemplates {
  supporting: string;
  exception: string;
  appeal: string;
}

export interface Settings {
  timeframes: Timeframes;
  templates: LetterTemplates;
}

export interface Persisted {
  version: 1;
  requests: PaRequest[];
  settings: Settings;
  privacyDismissed: boolean;
}
