import type {
  Alternative,
  ContactEntry,
  PaRequest,
  Persisted,
  PlanType,
  Reminder,
  RequestType,
  Settings,
  Status,
  TriedMedication,
  TriedOutcome,
  Urgency,
} from "../types";
import { PLAN_TYPES, REQUEST_TYPES, STATUSES, TRIED_OUTCOMES, URGENCIES } from "../types";
import { buildSample } from "./sample";
import { defaultSettings, normalizeSettings } from "./settings";

export const STORAGE_KEY = "rxauthly.v1";

export interface ExportFile {
  app: "rxauthly";
  version: 1;
  exportedAt: string;
  requests: PaRequest[];
  settings: Settings;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function boolMap(value: unknown): Record<string, boolean> {
  const source = asRecord(value);
  if (!source) return {};
  const next: Record<string, boolean> = {};
  Object.entries(source).forEach(([key, entry]) => {
    if (key === "__proto__" || key === "constructor" || key === "prototype") return;
    if (typeof entry === "boolean") next[key] = entry;
  });
  return next;
}

function tried(value: unknown): TriedMedication[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const record = asRecord(entry);
    if (!record || !str(record.name).trim()) return [];
    const outcome = oneOf<TriedOutcome>(record.outcome, TRIED_OUTCOMES) ?? "ineffective";
    return [
      {
        id: str(record.id) || `med-${Math.random().toString(16).slice(2)}`,
        name: str(record.name),
        startDate: str(record.startDate),
        endDate: str(record.endDate),
        duration: str(record.duration),
        outcome,
        detail: str(record.detail),
      },
    ];
  });
}

function alternatives(value: unknown): Alternative[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const record = asRecord(entry);
    if (!record || !str(record.name).trim()) return [];
    return [
      {
        id: str(record.id) || `alt-${Math.random().toString(16).slice(2)}`,
        name: str(record.name),
        tried: Boolean(record.tried),
        notes: str(record.notes),
      },
    ];
  });
}

function contacts(value: unknown): ContactEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const record = asRecord(entry);
    if (!record) return [];
    const contact = str(record.contact);
    const notes = str(record.notes);
    const referenceNumber = str(record.referenceNumber);
    if (!contact && !notes && !referenceNumber) return [];
    return [
      {
        id: str(record.id) || `call-${Math.random().toString(16).slice(2)}`,
        at: str(record.at),
        contact,
        referenceNumber,
        notes,
      },
    ];
  });
}

function reminders(value: unknown): Reminder[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const record = asRecord(entry);
    if (!record || !str(record.note).trim()) return [];
    return [
      {
        id: str(record.id) || `rem-${Math.random().toString(16).slice(2)}`,
        due: str(record.due),
        note: str(record.note),
        done: Boolean(record.done),
      },
    ];
  });
}

export function normalizeRequest(value: unknown): PaRequest | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = str(record.id).trim();
  const planType = oneOf<PlanType>(record.planType, PLAN_TYPES);
  const requestType = oneOf<RequestType>(record.requestType, REQUEST_TYPES);
  const urgency = oneOf<Urgency>(record.urgency, URGENCIES);
  const status = oneOf<Status>(record.status, STATUSES);
  if (!id || !planType || !requestType || !urgency || !status) return null;
  const now = new Date().toISOString();
  return {
    id,
    patientRef: str(record.patientRef),
    caseNumber: str(record.caseNumber),
    drugName: str(record.drugName),
    strength: str(record.strength),
    dosageForm: str(record.dosageForm),
    quantity: str(record.quantity),
    daysSupply: str(record.daysSupply),
    ndc: str(record.ndc),
    prescriber: str(record.prescriber),
    prescriberNpi: str(record.prescriberNpi),
    pharmacy: str(record.pharmacy),
    planType,
    planName: str(record.planName),
    requestType,
    urgency,
    receivedAt: str(record.receivedAt),
    supportingStatementAt: str(record.supportingStatementAt),
    status,
    denialNoticeDate: str(record.denialNoticeDate),
    redeterminationRequestedAt: str(record.redeterminationRequestedAt),
    approvalExpires: str(record.approvalExpires),
    planLimit: str(record.planLimit),
    currentTier: str(record.currentTier),
    requestedTier: str(record.requestedTier),
    stepRequirement: str(record.stepRequirement),
    diagnosisCode: str(record.diagnosisCode),
    diagnosis: str(record.diagnosis),
    labs: str(record.labs),
    allergies: str(record.allergies),
    clinicalNotes: str(record.clinicalNotes),
    triedMedications: tried(record.triedMedications),
    alternatives: alternatives(record.alternatives),
    contacts: contacts(record.contacts),
    reminders: reminders(record.reminders),
    checklist: boolMap(record.checklist),
    createdAt: str(record.createdAt) || now,
    updatedAt: str(record.updatedAt) || now,
  };
}

export function requestsFromUnknown(value: unknown): PaRequest[] | null {
  if (!Array.isArray(value)) return null;
  const requests = value.map(normalizeRequest);
  if (value.length > 0 && requests.every((request) => request === null)) return null;
  return requests.filter((request): request is PaRequest => request !== null);
}

export function initialState(now = new Date()): Persisted {
  return {
    version: 1,
    requests: buildSample(now),
    settings: defaultSettings(),
    privacyDismissed: false,
  };
}

export function serializeExport(state: Pick<Persisted, "requests" | "settings">, now = new Date()): string {
  const file: ExportFile = {
    app: "rxauthly",
    version: 1,
    exportedAt: now.toISOString(),
    requests: state.requests,
    settings: state.settings,
  };
  return JSON.stringify(file, null, 2);
}

export function parseImport(
  raw: string,
  currentSettings: Settings,
): { ok: true; requests: PaRequest[]; settings: Settings } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That file is not JSON." };
  }
  const record = asRecord(data);
  if (!record) return { ok: false, error: "The JSON file needs an object at the top level." };
  if (record.app !== undefined && record.app !== "rxauthly") {
    return { ok: false, error: "This JSON is not an RxAuthly export." };
  }
  if (record.version !== undefined && record.version !== 1) {
    return { ok: false, error: "This export uses a version RxAuthly cannot read." };
  }
  const requests = requestsFromUnknown(record.requests);
  if (!requests) return { ok: false, error: "No requests were found in that file." };
  const settings = record.settings === undefined ? currentSettings : normalizeSettings(record.settings);
  return { ok: true, requests, settings };
}

export function loadState(): { state: Persisted; recovered: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: initialState(), recovered: false };
    const parsed = parseImport(raw, defaultSettings());
    if (!parsed.ok) {
      localStorage.setItem(`${STORAGE_KEY}.bak`, raw);
      return { state: initialState(), recovered: true };
    }
    const record = JSON.parse(raw) as Record<string, unknown>;
    return {
      state: {
        version: 1,
        requests: parsed.requests,
        settings: parsed.settings,
        privacyDismissed: Boolean(record.privacyDismissed),
      },
      recovered: false,
    };
  } catch {
    return { state: initialState(), recovered: false };
  }
}

export function saveState(state: Persisted): { ok: true } | { ok: false; error: string } {
  try {
    const payload = serializeExport(state);
    const withPrivacy = JSON.parse(payload) as ExportFile & { privacyDismissed: boolean };
    withPrivacy.privacyDismissed = state.privacyDismissed;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withPrivacy));
    return { ok: true };
  } catch {
    return { ok: false, error: "This browser refused to store the file. Export a JSON backup before you continue." };
  }
}
