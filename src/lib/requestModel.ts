import type {
  Alternative,
  ContactEntry,
  PaRequest,
  Reminder,
  TriedMedication,
} from "../types";

export function uid(prefix = "id"): string {
  const cryptoApi = globalThis.crypto;
  const id = cryptoApi?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

export function blankRequest(now = new Date()): PaRequest {
  const iso = now.toISOString();
  return {
    id: uid("req"),
    patientRef: "",
    caseNumber: "",
    drugName: "",
    strength: "",
    dosageForm: "",
    quantity: "",
    daysSupply: "",
    ndc: "",
    prescriber: "",
    prescriberNpi: "",
    pharmacy: "",
    planType: "part-d",
    planName: "",
    requestType: "prior-auth",
    urgency: "standard",
    receivedAt: iso,
    supportingStatementAt: "",
    status: "draft",
    denialNoticeDate: "",
    redeterminationRequestedAt: "",
    approvalExpires: "",
    planLimit: "",
    currentTier: "",
    requestedTier: "",
    stepRequirement: "",
    diagnosisCode: "",
    diagnosis: "",
    labs: "",
    allergies: "",
    clinicalNotes: "",
    triedMedications: [],
    alternatives: [],
    contacts: [],
    reminders: [],
    checklist: {},
    createdAt: iso,
    updatedAt: iso,
  };
}

function trim(value: string): string {
  return value.trim();
}

export function cleanRequest(request: PaRequest, now = new Date()): PaRequest {
  return {
    ...request,
    patientRef: trim(request.patientRef),
    caseNumber: trim(request.caseNumber),
    drugName: trim(request.drugName),
    strength: trim(request.strength),
    dosageForm: trim(request.dosageForm),
    quantity: trim(request.quantity),
    daysSupply: trim(request.daysSupply),
    ndc: trim(request.ndc),
    prescriber: trim(request.prescriber),
    prescriberNpi: trim(request.prescriberNpi),
    pharmacy: trim(request.pharmacy),
    planName: trim(request.planName),
    planLimit: trim(request.planLimit),
    currentTier: trim(request.currentTier),
    requestedTier: trim(request.requestedTier),
    stepRequirement: trim(request.stepRequirement),
    diagnosisCode: trim(request.diagnosisCode).toUpperCase(),
    diagnosis: trim(request.diagnosis),
    labs: trim(request.labs),
    allergies: trim(request.allergies),
    clinicalNotes: trim(request.clinicalNotes),
    triedMedications: request.triedMedications
      .map((item) => ({
        ...item,
        name: trim(item.name),
        startDate: trim(item.startDate),
        endDate: trim(item.endDate),
        duration: trim(item.duration),
        detail: trim(item.detail),
      }))
      .filter((item) => item.name),
    alternatives: request.alternatives
      .map((item) => ({ ...item, name: trim(item.name), notes: trim(item.notes) }))
      .filter((item) => item.name),
    contacts: request.contacts
      .map((item) => ({
        ...item,
        contact: trim(item.contact),
        referenceNumber: trim(item.referenceNumber),
        notes: trim(item.notes),
      }))
      .filter((item) => item.contact || item.notes || item.referenceNumber),
    reminders: request.reminders
      .map((item) => ({ ...item, note: trim(item.note), due: trim(item.due) }))
      .filter((item) => item.note),
    updatedAt: now.toISOString(),
  };
}

export function blankTried(now = new Date()): TriedMedication {
  void now;
  return {
    id: uid("med"),
    name: "",
    startDate: "",
    endDate: "",
    duration: "",
    outcome: "ineffective",
    detail: "",
  };
}

export function blankAlternative(): Alternative {
  return { id: uid("alt"), name: "", tried: false, notes: "" };
}

export function blankContact(now = new Date()): ContactEntry {
  return { id: uid("call"), at: now.toISOString(), contact: "", referenceNumber: "", notes: "" };
}

export function blankReminder(now = new Date()): Reminder {
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    id: uid("rem"),
    due: `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`,
    note: "",
    done: false,
  };
}

export function isSampleRequest(request: PaRequest): boolean {
  return request.id.startsWith("sample-");
}

export function searchText(request: PaRequest): string {
  return [
    request.patientRef,
    request.caseNumber,
    request.drugName,
    request.strength,
    request.dosageForm,
    request.ndc,
    request.prescriber,
    request.pharmacy,
    request.planName,
    request.diagnosis,
    request.diagnosisCode,
    request.clinicalNotes,
    request.stepRequirement,
    request.planLimit,
    ...request.triedMedications.map((item) => `${item.name} ${item.detail}`),
    ...request.alternatives.map((item) => `${item.name} ${item.notes}`),
    ...request.contacts.map((item) => `${item.contact} ${item.referenceNumber} ${item.notes}`),
    ...request.reminders.map((item) => item.note),
  ]
    .join(" ")
    .toLowerCase();
}

export function ndcWarning(ndc: string): string | null {
  const digits = ndc.replace(/\D/g, "");
  if (!ndc.trim() || digits.length === 10 || digits.length === 11) return null;
  return "NDCs are usually 10 digits (label) or 11 digits (5-4-2 billing). This is optional.";
}
