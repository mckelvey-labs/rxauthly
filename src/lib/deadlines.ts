import type { PaRequest, PlanType, Reminder, Settings, Status } from "../types";
import {
  addCalendarDays,
  addHours,
  calendarDaysUntil,
  endOfDay,
  formatDateOnly,
  formatDateTime,
  formatDay,
  formatRemaining,
  parseDateOnly,
  parseIso,
} from "./dates";
import { isExceptionType, isPartDPlan } from "./labels";
import { CMS_DEFAULTS, settingNote } from "./timeframes";

export interface DecisionClock {
  tone: "overdue" | "soon" | "ok" | "waiting" | "muted";
  dueAt: Date | null;
  countsAsOverdue: boolean;
  countsAsDueSoon: boolean;
  countsAsWaiting: boolean;
  title: string;
  short: string;
  detail: string;
  basis: string;
}

export interface AppealWindow {
  tone: "none" | "needs-date" | "open" | "closing" | "closed" | "late" | "info";
  dueAt: Date | null;
  title: string;
  short: string;
  detail: string;
  basis: string;
}

export interface RenewalInfo {
  tone: "none" | "missing" | "ok" | "soon" | "expired";
  expires: Date | null;
  title: string;
  short: string;
  detail: string;
}

export type Highlight = "overdue" | "soon" | "renewal" | "waiting" | "none";

export interface DecoratedRequest {
  request: PaRequest;
  clock: DecisionClock;
  appeal: AppealWindow;
  renewal: RenewalInfo;
  remindersDue: Reminder[];
  highlight: Highlight;
}

const ACTIVE: Status[] = ["submitted", "pending-info", "redetermination"];

export function scopeNote(plan: PlanType): string {
  if (plan === "part-d") {
    return "General CMS Part D timeframe. Verify before you rely on it. Clocks run on calendar time, including weekends and holidays.";
  }
  if (plan === "ma-pd") {
    return "Medicare Advantage-PD generally follows Part D clocks for Part D drugs. General CMS timeframe — verify. Clocks run on calendar time, including weekends and holidays.";
  }
  return "Planning aid only. Commercial and Medicaid clocks are plan- and state-specific and may not match these Part D settings. Verify. Calendar time, including weekends, is how the Part D figures are counted.";
}

function clockBase(partial: Omit<DecisionClock, "tone" | "countsAsOverdue" | "countsAsDueSoon" | "countsAsWaiting" | "short"> & { short?: string }, now: Date, dueSoonHours: number, draft: boolean): DecisionClock {
  if (!partial.dueAt) {
    return {
      ...partial,
      short: partial.short ?? partial.title,
      tone: draft ? "muted" : "waiting",
      countsAsOverdue: false,
      countsAsDueSoon: false,
      countsAsWaiting: !draft,
    };
  }
  const remaining = partial.dueAt.getTime() - now.getTime();
  const overdue = remaining <= 0;
  const soon = !overdue && remaining <= dueSoonHours * 3_600_000;
  const short = formatRemaining(partial.dueAt, now);
  if (draft) {
    return {
      ...partial,
      short: `Projected ${short}`,
      tone: "muted",
      countsAsOverdue: false,
      countsAsDueSoon: false,
      countsAsWaiting: false,
    };
  }
  return {
    ...partial,
    short,
    tone: overdue ? "overdue" : soon ? "soon" : "ok",
    countsAsOverdue: overdue,
    countsAsDueSoon: soon,
    countsAsWaiting: false,
  };
}

export function decisionClock(request: PaRequest, settings: Settings, now: Date): DecisionClock {
  const frames = settings.timeframes;
  const basis = scopeNote(request.planType);
  const draft = request.status === "draft";
  const partD = isPartDPlan(request.planType);

  if (request.status === "approved" || request.status === "denied" || request.status === "approved-on-appeal") {
    return {
      tone: "muted",
      dueAt: null,
      countsAsOverdue: false,
      countsAsDueSoon: false,
      countsAsWaiting: false,
      title: "No open decision clock",
      short: request.status === "denied" ? "Decision issued — denial" : "No open decision clock",
      detail:
        request.status === "denied"
          ? "The coverage decision is a denial. Use the redetermination window below. A plan redetermination is a separate clock from this one."
          : "This request is approved. The renewal date is separate from the decision clock.",
      basis,
    };
  }

  if (request.status === "redetermination") {
    const start = parseIso(request.redeterminationRequestedAt);
    if (!start) {
      return {
        tone: "waiting",
        dueAt: null,
        countsAsOverdue: false,
        countsAsDueSoon: false,
        countsAsWaiting: true,
        title: "Redetermination clock needs a request time",
        short: "Redetermination time needed",
        detail:
          "Enter the date and time the plan received the redetermination. A standard plan redetermination is generally 7 calendar days. An expedited one is generally 72 hours — not the 24-hour coverage-determination clock. If the plan upholds the denial, the Independent Review Entity is a later step and is not calculated here.",
        basis,
      };
    }
    const expedited = request.urgency === "expedited";
    const dueAt = expedited ? addHours(start, frames.redeterminationExpeditedHours) : addCalendarDays(start, frames.redeterminationStandardDays);
    const rule = expedited
      ? settingNote(frames.redeterminationExpeditedHours, CMS_DEFAULTS.redeterminationExpeditedHours, "hours")
      : settingNote(frames.redeterminationStandardDays, CMS_DEFAULTS.redeterminationStandardDays, "calendar days");
    return clockBase(
      {
        dueAt,
        title: expedited ? "Expedited plan redetermination" : "Standard plan redetermination",
        detail: `Due ${rule} after the plan received the redetermination request (${formatDateTime(start.toISOString())}). ${
          expedited ? "This is the redetermination clock, not the 24-hour expedited coverage determination. " : ""
        }Pending information does not, by itself, pause a Part D clock. Independent Review Entity timeframes are not calculated here.${
          partD ? "" : " Non-Part D appeal clocks often differ."
        }`,
        basis,
      },
      now,
      frames.dueSoonHours,
      false,
    );
  }

  const exception = isExceptionType(request.requestType) && frames.exceptionFromSupportingStatement;
  if (exception && !parseIso(request.supportingStatementAt)) {
    return {
      tone: draft ? "muted" : "waiting",
      dueAt: null,
      countsAsOverdue: false,
      countsAsDueSoon: false,
      countsAsWaiting: !draft,
      title: draft ? "Draft · exception clock has not started" : "Exception clock has not started",
      short: draft ? "Draft · waiting on statement" : "Waiting on supporting statement",
      detail: draft
        ? "This file is still a draft. For a formulary, tiering, step-therapy, or quantity-limit exception, the Part D clock generally starts when the plan receives the prescriber's supporting statement."
        : "No time is recorded for the prescriber's supporting statement. For formulary, tiering, step-therapy, and quantity-limit exceptions, the Part D decision clock generally starts when that statement reaches the plan. The hours are the coverage-determination hours (generally 72, or 24 if expedited). Pending information does not start the clock.",
      basis,
    };
  }

  const start = exception ? parseIso(request.supportingStatementAt) : parseIso(request.receivedAt);
  if (!start) {
    return {
      tone: draft ? "muted" : "waiting",
      dueAt: null,
      countsAsOverdue: false,
      countsAsDueSoon: false,
      countsAsWaiting: !draft,
      title: "Receipt time needed",
      short: "Receipt time needed",
      detail: exception
        ? "Enter when the plan received the prescriber's supporting statement."
        : "Enter the date and time the plan received the request. A prior authorization is a coverage determination counted from receipt.",
      basis,
    };
  }

  const expedited = request.urgency === "expedited";
  const hours = expedited ? frames.expeditedDecisionHours : frames.standardDecisionHours;
  const cmsHours = expedited ? CMS_DEFAULTS.expeditedDecisionHours : CMS_DEFAULTS.standardDecisionHours;
  const dueAt = addHours(start, hours);
  const from = exception ? "the plan received the prescriber's supporting statement" : "the plan received the request";
  const kind = exception ? "exception request" : "coverage determination";
  const pending =
    request.status === "pending-info"
      ? " Pending information does not, by itself, pause a Part D decision clock."
      : "";
  const draftNote = draft ? " This case is still a draft, so the plan's clock has not started. The time below is a projection." : "";
  return clockBase(
    {
      dueAt,
      title: `${expedited ? "Expedited" : "Standard"} ${kind}`,
      detail: `Due ${settingNote(hours, cmsHours, "hours")} after ${from} (${formatDateTime(start.toISOString())}).${pending}${draftNote}`,
      basis,
    },
    now,
    frames.dueSoonHours,
    draft,
  );
}

export function appealWindow(request: PaRequest, settings: Settings, now: Date): AppealWindow {
  const basis = `${scopeNote(request.planType)} The Part D redetermination request window is generally ${settingNote(
    settings.timeframes.redeterminationFilingDays,
    CMS_DEFAULTS.redeterminationFilingDays,
    "calendar days",
  )} from the denial notice. Count through the end of that calendar day, and confirm the date printed on the notice.`;

  const relevant = request.status === "denied" || request.status === "redetermination" || request.status === "approved-on-appeal" || request.denialNoticeDate;
  if (!relevant) {
    return { tone: "none", dueAt: null, title: "", short: "", detail: "", basis: "" };
  }
  if (!request.denialNoticeDate) {
    if (request.status === "denied" || request.status === "redetermination") {
      return {
        tone: "needs-date",
        dueAt: null,
        title: "Denial notice date needed",
        short: "Denial date needed",
        detail: "Enter the date on the denial notice. The Part D window to request a redetermination is generally 65 calendar days from that notice.",
        basis,
      };
    }
    return { tone: "none", dueAt: null, title: "", short: "", detail: "", basis: "" };
  }

  const notice = parseDateOnly(request.denialNoticeDate);
  if (!notice) {
    return {
      tone: "needs-date",
      dueAt: null,
      title: "Denial notice date needed",
      short: "Denial date needed",
      detail: "The denial notice date could not be read. Use YYYY-MM-DD.",
      basis,
    };
  }

  const lastDay = addCalendarDays(notice, settings.timeframes.redeterminationFilingDays);
  const dueAt = endOfDay(lastDay);
  const daysLeft = calendarDaysUntil(lastDay, now);
  const closed = now.getTime() > dueAt.getTime();
  const filed = parseIso(request.redeterminationRequestedAt);
  const filedLate = Boolean(filed && filed.getTime() > dueAt.getTime());
  const lastLabel = formatDay(lastDay);
  const noticeLabel = formatDateOnly(request.denialNoticeDate);

  if (request.status === "redetermination" && filedLate) {
    return {
      tone: "late",
      dueAt,
      title: "Redetermination may be untimely",
      short: "Filed after the general window",
      detail: `The request time is after ${lastLabel}, the general last day (notice ${noticeLabel}). The plan may dismiss it as untimely. The decision clock above still shows your planning due date. Verify.`,
      basis,
    };
  }

  if (request.status === "redetermination") {
    return {
      tone: "info",
      dueAt,
      title: "Inside the general filing window",
      short: "Filing window was open",
      detail: `The redetermination request time is on or before ${lastLabel}. The active clock is the plan's decision, above. Last day is a general CMS figure — verify the notice.`,
      basis,
    };
  }

  if (request.status === "approved-on-appeal") {
    return {
      tone: "info",
      dueAt,
      title: "Approved on appeal",
      short: "Approved on appeal",
      detail: `Denial notice ${noticeLabel}. The general filing last day was ${lastLabel}. This approval is already on file.`,
      basis,
    };
  }

  if (request.status !== "denied") {
    return {
      tone: "info",
      dueAt,
      title: "Denial notice on file",
      short: `Notice ${noticeLabel}`,
      detail: `A denial notice date is recorded. The general last day to request redetermination is ${lastLabel}.`,
      basis,
    };
  }

  if (closed) {
    return {
      tone: "closed",
      dueAt,
      title: "Redetermination window closed",
      short: "Filing window closed",
      detail: `The general last day was ${lastLabel} (notice ${noticeLabel}). A late request may be dismissed. Verify the date on the denial letter before you tell the office the window is gone.`,
      basis,
    };
  }

  const closing = daysLeft <= settings.timeframes.appealAlertDays;
  return {
    tone: closing ? "closing" : "open",
    dueAt,
    title: closing ? "Redetermination window closing" : "Redetermination window open",
    short: daysLeft === 0 ? "Last day to file" : `${daysLeft}d left to file`,
    detail: `Generally ${settings.timeframes.redeterminationFilingDays} calendar days from the notice dated ${noticeLabel}. Last day ${lastLabel}, through the end of that day. ${daysLeft} calendar day${daysLeft === 1 ? "" : "s"} left. Verify the date on the notice.`,
    basis,
  };
}

export function renewalInfo(request: PaRequest, settings: Settings, now: Date): RenewalInfo {
  const approved = request.status === "approved" || request.status === "approved-on-appeal";
  if (!approved && !request.approvalExpires) {
    return { tone: "none", expires: null, title: "", short: "", detail: "" };
  }
  if (!request.approvalExpires) {
    return {
      tone: approved ? "missing" : "none",
      expires: null,
      title: approved ? "No expiration on file" : "",
      short: approved ? "No expiration date" : "",
      detail: approved ? "Add the approval expiration date so the renewal alert can run." : "",
    };
  }
  const expires = parseDateOnly(request.approvalExpires);
  if (!expires) {
    return { tone: "missing", expires: null, title: "Expiration date needs review", short: "Check expiration", detail: "Use YYYY-MM-DD for the approval expiration.", };
  }
  const days = calendarDaysUntil(expires, now);
  const when = formatDay(expires);
  if (!approved) {
    return {
      tone: "none",
      expires,
      title: "Expiration date on file",
      short: `Expires ${when}`,
      detail: `Recorded expiration ${when}. Renewal alerts run when the status is approved.`,
    };
  }
  if (days < 0) {
    return {
      tone: "expired",
      expires,
      title: "Approval expired",
      short: `Expired ${Math.abs(days)}d ago`,
      detail: `The recorded expiration was ${when}. Start a renewal if therapy is still needed.`,
    };
  }
  if (days <= settings.timeframes.renewalAlertDays) {
    return {
      tone: "soon",
      expires,
      title: "Renewal due soon",
      short: days === 0 ? "Renewal due today" : `Renewal in ${days}d`,
      detail: `Expires ${when} (${days} calendar day${days === 1 ? "" : "s"}). Your renewal alert is ${settings.timeframes.renewalAlertDays} days. This is an office reminder, not a CMS decision clock.`,
    };
  }
  return {
    tone: "ok",
    expires,
    title: "Approval on file",
    short: `Expires in ${days}d`,
    detail: `Expires ${when}, outside the ${settings.timeframes.renewalAlertDays}-day renewal alert.`,
  };
}

export function reminderIsDue(reminder: Reminder, now: Date): boolean {
  if (reminder.done) return false;
  const due = parseDateOnly(reminder.due);
  if (!due) return false;
  return calendarDaysUntil(due, now) <= 0;
}

export function isOverdue(item: DecoratedRequest): boolean {
  return item.clock.countsAsOverdue || (item.appeal.tone === "closed" && item.request.status === "denied");
}

export function isDueSoon(item: DecoratedRequest): boolean {
  if (isOverdue(item)) return false;
  return item.clock.countsAsDueSoon || item.appeal.tone === "closing" || item.appeal.tone === "late";
}

export function isWaiting(item: DecoratedRequest): boolean {
  if (isOverdue(item) || isDueSoon(item)) return false;
  return item.clock.countsAsWaiting || item.appeal.tone === "needs-date";
}

export function isRenewalAlert(item: DecoratedRequest): boolean {
  return item.renewal.tone === "soon" || item.renewal.tone === "expired";
}

export function isAppealOpen(item: DecoratedRequest): boolean {
  return item.request.status === "denied" && (item.appeal.tone === "open" || item.appeal.tone === "closing");
}

export function isActive(item: DecoratedRequest): boolean {
  return ACTIVE.includes(item.request.status);
}

export function highlightOf(item: DecoratedRequest): Highlight {
  if (isOverdue(item)) return "overdue";
  if (isDueSoon(item)) return "soon";
  if (isRenewalAlert(item)) return "renewal";
  if (isWaiting(item)) return "waiting";
  return "none";
}

export function queueLine(item: DecoratedRequest): string {
  if (item.clock.countsAsOverdue) return item.clock.short;
  if (item.appeal.tone === "closed" && item.request.status === "denied") return item.appeal.short;
  if (item.clock.countsAsDueSoon) return item.clock.short;
  if (item.appeal.tone === "closing" || item.appeal.tone === "late" || (item.appeal.tone === "open" && item.request.status === "denied")) {
    return item.appeal.short;
  }
  if (isRenewalAlert(item)) return item.renewal.short;
  if (item.clock.countsAsWaiting || item.appeal.tone === "needs-date") return item.clock.short || item.appeal.short;
  if (item.clock.tone === "ok") return item.clock.short;
  if (item.renewal.tone === "ok" || item.renewal.tone === "missing") return item.renewal.short;
  return item.clock.short || item.clock.title;
}

function sortStamp(item: DecoratedRequest): number {
  if (item.highlight === "renewal" && item.renewal.expires) return item.renewal.expires.getTime();
  if (item.clock.dueAt) return item.clock.dueAt.getTime();
  if (item.appeal.dueAt) return item.appeal.dueAt.getTime();
  return Number.POSITIVE_INFINITY;
}

export function decorate(request: PaRequest, settings: Settings, now: Date): DecoratedRequest {
  const item: DecoratedRequest = {
    request,
    clock: decisionClock(request, settings, now),
    appeal: appealWindow(request, settings, now),
    renewal: renewalInfo(request, settings, now),
    remindersDue: request.reminders.filter((reminder) => reminderIsDue(reminder, now)),
    highlight: "none",
  };
  item.highlight = highlightOf(item);
  return item;
}

const RANK: Record<Highlight, number> = { overdue: 0, soon: 1, renewal: 2, waiting: 3, none: 4 };

export function decorateAll(requests: PaRequest[], settings: Settings, now: Date): DecoratedRequest[] {
  return requests.map((request) => decorate(request, settings, now)).sort((a, b) => {
    const rank = RANK[a.highlight] - RANK[b.highlight];
    if (rank !== 0) return rank;
    const stamp = sortStamp(a) - sortStamp(b);
    if (stamp !== 0) return stamp;
    return a.request.drugName.localeCompare(b.request.drugName);
  });
}
