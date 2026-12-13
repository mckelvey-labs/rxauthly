import type { PlanType, RequestType, Status, TriedOutcome, Urgency } from "../types";

export const PLAN_LABEL: Record<PlanType, string> = {
  "part-d": "Medicare Part D",
  "ma-pd": "Medicare Advantage-PD",
  commercial: "Commercial",
  medicaid: "Medicaid",
};

export const REQUEST_LABEL: Record<RequestType, string> = {
  "prior-auth": "Prior authorization",
  "formulary-exception": "Formulary exception",
  "tiering-exception": "Tiering exception",
  "step-therapy-exception": "Step-therapy exception",
  "quantity-limit-exception": "Quantity-limit exception",
};

export const REQUEST_BLURB: Record<RequestType, string> = {
  "prior-auth": "Formulary drug that needs a coverage determination before the plan will pay.",
  "formulary-exception":
    "Non-formulary drug. The prescriber must say why each formulary alternative would be less effective or harmful.",
  "tiering-exception":
    "Formulary drug. Asking for a lower cost-share tier because preferred alternatives would be less effective or harmful.",
  "step-therapy-exception": "Asking to skip the plan's required prerequisite drugs.",
  "quantity-limit-exception": "Asking for more than the plan's quantity limit.",
};

export const STATUS_LABEL: Record<Status, string> = {
  draft: "Draft",
  submitted: "Submitted",
  "pending-info": "Pending info",
  approved: "Approved",
  denied: "Denied",
  redetermination: "Redetermination/Appeal",
  "approved-on-appeal": "Approved on appeal",
};

export const OUTCOME_LABEL: Record<TriedOutcome, string> = {
  ineffective: "Ineffective",
  "adverse-effect": "Adverse effect",
  contraindicated: "Contraindicated",
};

export function urgencyLabel(urgency: Urgency): string {
  return urgency === "expedited" ? "Expedited" : "Standard";
}

export function isExceptionType(type: RequestType): boolean {
  return type !== "prior-auth";
}

export function isPartDPlan(plan: PlanType): boolean {
  return plan === "part-d" || plan === "ma-pd";
}
