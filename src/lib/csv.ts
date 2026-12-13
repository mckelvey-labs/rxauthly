import type { PaRequest, Settings } from "../types";
import { decorate } from "./deadlines";
import { formatAlternatives, formatTried } from "./letters";
import { PLAN_LABEL, REQUEST_LABEL, STATUS_LABEL, urgencyLabel } from "./labels";

function csvCell(value: string): string {
  let safe = value ?? "";
  if (/^[=+\-@\t]/.test(safe)) safe = `'${safe}`;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

const COLUMNS = [
  "id",
  "patientRef",
  "caseNumber",
  "status",
  "urgency",
  "requestType",
  "planType",
  "planName",
  "drugName",
  "strength",
  "dosageForm",
  "quantity",
  "daysSupply",
  "ndc",
  "prescriber",
  "prescriberNpi",
  "pharmacy",
  "receivedAt",
  "supportingStatementAt",
  "denialNoticeDate",
  "redeterminationRequestedAt",
  "approvalExpires",
  "decisionDue",
  "decisionTitle",
  "appealDeadline",
  "renewal",
  "diagnosisCode",
  "diagnosis",
  "clinicalNotes",
  "allergies",
  "labs",
  "triedMedications",
  "alternatives",
] as const;

export function requestsToCsv(requests: PaRequest[], settings: Settings, now = new Date()): string {
  const lines = [COLUMNS.join(",")];
  requests.forEach((request) => {
    const view = decorate(request, settings, now);
    const row: Record<(typeof COLUMNS)[number], string> = {
      id: request.id,
      patientRef: request.patientRef,
      caseNumber: request.caseNumber,
      status: STATUS_LABEL[request.status],
      urgency: urgencyLabel(request.urgency),
      requestType: REQUEST_LABEL[request.requestType],
      planType: PLAN_LABEL[request.planType],
      planName: request.planName,
      drugName: request.drugName,
      strength: request.strength,
      dosageForm: request.dosageForm,
      quantity: request.quantity,
      daysSupply: request.daysSupply,
      ndc: request.ndc,
      prescriber: request.prescriber,
      prescriberNpi: request.prescriberNpi,
      pharmacy: request.pharmacy,
      receivedAt: request.receivedAt,
      supportingStatementAt: request.supportingStatementAt,
      denialNoticeDate: request.denialNoticeDate,
      redeterminationRequestedAt: request.redeterminationRequestedAt,
      approvalExpires: request.approvalExpires,
      decisionDue: view.clock.dueAt ? view.clock.dueAt.toISOString() : "",
      decisionTitle: view.clock.title,
      appealDeadline: view.appeal.dueAt ? view.appeal.dueAt.toISOString() : "",
      renewal: view.renewal.short,
      diagnosisCode: request.diagnosisCode,
      diagnosis: request.diagnosis,
      clinicalNotes: request.clinicalNotes,
      allergies: request.allergies,
      labs: request.labs,
      triedMedications: formatTried(request),
      alternatives: formatAlternatives(request),
    };
    lines.push(COLUMNS.map((column) => csvCell(row[column])).join(","));
  });
  return `\uFEFF${lines.join("\r\n")}`;
}
