import type { Timeframes } from "../types";

/** General CMS Part D figures. Staff must verify; these are not legal advice. */
export const CMS_DEFAULTS = {
  standardDecisionHours: 72,
  expeditedDecisionHours: 24,
  redeterminationFilingDays: 65,
  redeterminationStandardDays: 7,
  redeterminationExpeditedHours: 72,
} as const;

export function defaultTimeframes(): Timeframes {
  return {
    standardDecisionHours: CMS_DEFAULTS.standardDecisionHours,
    expeditedDecisionHours: CMS_DEFAULTS.expeditedDecisionHours,
    exceptionFromSupportingStatement: true,
    redeterminationFilingDays: CMS_DEFAULTS.redeterminationFilingDays,
    redeterminationStandardDays: CMS_DEFAULTS.redeterminationStandardDays,
    redeterminationExpeditedHours: CMS_DEFAULTS.redeterminationExpeditedHours,
    renewalAlertDays: 30,
    dueSoonHours: 24,
    appealAlertDays: 14,
  };
}

export function settingNote(value: number, cms: number, unit: string): string {
  const base = `${value} ${unit}`;
  if (value === cms) return `${base} — general CMS timeframe`;
  return `${base} — your setting; the general CMS timeframe is ${cms} ${unit}`;
}

const LIMITS: Record<Exclude<keyof Timeframes, "exceptionFromSupportingStatement">, [number, number]> = {
  standardDecisionHours: [1, 24 * 30],
  expeditedDecisionHours: [1, 24 * 14],
  redeterminationFilingDays: [1, 365],
  redeterminationStandardDays: [1, 90],
  redeterminationExpeditedHours: [1, 24 * 14],
  renewalAlertDays: [1, 365],
  dueSoonHours: [1, 24 * 14],
  appealAlertDays: [1, 180],
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function normalizeTimeframes(value: unknown): Timeframes {
  const defaults = defaultTimeframes();
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const next = { ...defaults, exceptionFromSupportingStatement: source.exceptionFromSupportingStatement !== false };
  (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).forEach((key) => {
    const [min, max] = LIMITS[key];
    next[key] = clampNumber(source[key], defaults[key], min, max);
  });
  if (typeof source.exceptionFromSupportingStatement === "boolean") {
    next.exceptionFromSupportingStatement = source.exceptionFromSupportingStatement;
  }
  return next;
}
