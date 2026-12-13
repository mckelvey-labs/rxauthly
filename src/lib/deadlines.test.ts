import { describe, expect, it } from "vitest";
import { appealWindow, decisionClock, decorate, decorateAll, isActive, renewalInfo } from "./deadlines";
import { addCalendarDays, endOfDay, hoursFrom, parseDateOnly, parseIso } from "./dates";
import { blankRequest } from "./requestModel";
import { buildSample } from "./sample";
import { defaultSettings } from "./settings";
import type { PaRequest } from "../types";

const NOW = new Date(2026, 5, 15, 12, 0, 0);

function request(patch: Partial<PaRequest>): PaRequest {
  return { ...blankRequest(NOW), id: "t1", patientRef: "A.B.", drugName: "Test drug", ...patch };
}

describe("decision clocks", () => {
  const settings = defaultSettings();

  it("counts a standard Part D prior authorization as 72 hours from receipt", () => {
    const received = new Date(2026, 5, 15, 9, 0, 0).toISOString();
    const clock = decisionClock(
      request({ planType: "part-d", requestType: "prior-auth", urgency: "standard", status: "submitted", receivedAt: received }),
      settings,
      NOW,
    );
    expect(clock.dueAt!.getTime() - parseIso(received)!.getTime()).toBe(72 * 3_600_000);
    expect(clock.detail).toContain("72 hours");
    expect(clock.basis.toLowerCase()).toContain("verify");
    expect(clock.basis).toContain("CMS");
  });

  it("counts an expedited coverage determination as 24 hours", () => {
    const received = hoursFrom(NOW, -18);
    const clock = decisionClock(
      request({ urgency: "expedited", status: "submitted", receivedAt: received, requestType: "prior-auth" }),
      settings,
      NOW,
    );
    expect(clock.dueAt!.getTime() - parseIso(received)!.getTime()).toBe(24 * 3_600_000);
    expect(clock.countsAsDueSoon).toBe(true);
    expect(clock.countsAsOverdue).toBe(false);
  });

  it("starts an exception clock at the supporting statement, not at receipt", () => {
    const received = hoursFrom(NOW, -10);
    const statement = hoursFrom(NOW, -2);
    const clock = decisionClock(
      request({
        requestType: "formulary-exception",
        status: "submitted",
        urgency: "standard",
        receivedAt: received,
        supportingStatementAt: statement,
      }),
      settings,
      NOW,
    );
    expect(clock.dueAt!.getTime() - parseIso(statement)!.getTime()).toBe(72 * 3_600_000);
    expect(clock.dueAt!.getTime() - parseIso(received)!.getTime()).not.toBe(72 * 3_600_000);
  });

  it("does not start an exception clock before the supporting statement arrives", () => {
    const clock = decisionClock(
      request({ requestType: "tiering-exception", status: "pending-info", supportingStatementAt: "", receivedAt: hoursFrom(NOW, -48) }),
      settings,
      NOW,
    );
    expect(clock.dueAt).toBeNull();
    expect(clock.countsAsWaiting).toBe(true);
    expect(clock.detail.toLowerCase()).toContain("supporting statement");
  });

  it("can start exception clocks at receipt when that setting is off", () => {
    const custom = defaultSettings();
    custom.timeframes.exceptionFromSupportingStatement = false;
    const received = hoursFrom(NOW, -3);
    const clock = decisionClock(
      request({ requestType: "step-therapy-exception", status: "submitted", receivedAt: received, supportingStatementAt: "" }),
      custom,
      NOW,
    );
    expect(clock.dueAt!.getTime() - parseIso(received)!.getTime()).toBe(72 * 3_600_000);
  });

  it("keeps a Part D clock running while information is pending", () => {
    const clock = decisionClock(
      request({ status: "pending-info", requestType: "prior-auth", urgency: "standard", receivedAt: hoursFrom(NOW, -100) }),
      settings,
      NOW,
    );
    expect(clock.countsAsOverdue).toBe(true);
    expect(clock.detail.toLowerCase()).toContain("does not, by itself, pause");
  });

  it("does not mark a draft overdue", () => {
    const clock = decisionClock(
      request({ status: "draft", requestType: "prior-auth", receivedAt: hoursFrom(NOW, -100) }),
      settings,
      NOW,
    );
    expect(clock.tone).toBe("muted");
    expect(clock.countsAsOverdue).toBe(false);
  });

  it("uses 72 hours for an expedited redetermination, not 24", () => {
    const filed = new Date(2026, 5, 14, 12, 0, 0).toISOString();
    const clock = decisionClock(
      request({ status: "redetermination", urgency: "expedited", redeterminationRequestedAt: filed, planType: "part-d" }),
      settings,
      NOW,
    );
    expect(clock.dueAt!.getTime() - parseIso(filed)!.getTime()).toBe(72 * 3_600_000);
    expect(clock.detail).toContain("not the 24-hour");
  });

  it("uses 7 calendar days for a standard redetermination", () => {
    const filed = new Date(2026, 5, 15, 15, 0, 0);
    const clock = decisionClock(
      request({ status: "redetermination", urgency: "standard", redeterminationRequestedAt: filed.toISOString() }),
      settings,
      NOW,
    );
    expect(clock.dueAt!.getDate()).toBe(22);
    expect(clock.dueAt!.getHours()).toBe(15);
    expect(clock.detail).toContain("7 calendar days");
  });

  it("labels commercial dates as a planning aid", () => {
    const clock = decisionClock(
      request({ planType: "commercial", status: "submitted", requestType: "prior-auth", receivedAt: hoursFrom(NOW, -1) }),
      settings,
      NOW,
    );
    expect(clock.basis).toContain("Planning aid");
  });

  it("mentions Medicare Advantage on MA-PD clocks", () => {
    const clock = decisionClock(
      request({ planType: "ma-pd", status: "submitted", receivedAt: hoursFrom(NOW, -1) }),
      settings,
      NOW,
    );
    expect(clock.basis).toContain("Advantage");
  });
});

describe("appeal window and renewal", () => {
  const settings = defaultSettings();

  it("ends the filing window at the end of notice date plus 65 calendar days", () => {
    const item = request({ status: "denied", denialNoticeDate: "2026-06-01", planType: "part-d" });
    const appeal = appealWindow(item, settings, NOW);
    const last = addCalendarDays(parseDateOnly("2026-06-01")!, 65);
    expect(appeal.dueAt!.getTime()).toBe(endOfDay(last).getTime());
    expect(appeal.tone === "open" || appeal.tone === "closing").toBe(true);
    expect(appeal.basis.toLowerCase()).toContain("verify");
  });

  it("marks a missed filing window overdue for a denial", () => {
    const item = request({ status: "denied", denialNoticeDate: "2026-01-01" });
    const view = decorate(item, settings, NOW);
    expect(view.appeal.tone).toBe("closed");
    expect(view.highlight).toBe("overdue");
  });

  it("flags a redetermination filed after the window", () => {
    const item = request({
      status: "redetermination",
      urgency: "standard",
      denialNoticeDate: "2026-01-01",
      redeterminationRequestedAt: new Date(2026, 5, 14, 9, 0, 0).toISOString(),
    });
    const view = decorate(item, settings, NOW);
    expect(view.appeal.tone).toBe("late");
    expect(view.highlight).toBe("soon");
  });

  it("alerts inside the renewal window and not outside it", () => {
    const soon = renewalInfo(request({ status: "approved", approvalExpires: "2026-07-01" }), settings, NOW);
    const later = renewalInfo(request({ status: "approved", approvalExpires: "2026-12-01" }), settings, NOW);
    const expired = renewalInfo(request({ status: "approved", approvalExpires: "2026-06-01" }), settings, NOW);
    expect(soon.tone).toBe("soon");
    expect(later.tone).toBe("ok");
    expect(expired.tone).toBe("expired");
  });
});

describe("sample queue", () => {
  const settings = defaultSettings();
  const now = new Date(2026, 11, 13, 15, 0, 0);
  const sample = buildSample(now);
  const view = decorateAll(sample, settings, now);
  const byId = (id: string) => view.find((item) => item.request.id === id)!;

  it("covers every status, request type, and plan type", () => {
    expect(new Set(sample.map((item) => item.status)).size).toBe(7);
    expect(new Set(sample.map((item) => item.requestType)).size).toBe(5);
    expect(new Set(sample.map((item) => item.planType)).size).toBe(4);
    expect(sample.some((item) => item.triedMedications.some((med) => med.outcome === "contraindicated"))).toBe(true);
    expect(sample.some((item) => item.alternatives.some((alt) => alt.tried) && item.alternatives.some((alt) => !alt.tried))).toBe(true);
  });

  it("shows overdue, due soon, waiting, an open appeal, and a renewal", () => {
    expect(byId("sample-humira").clock.countsAsOverdue).toBe(true);
    expect(byId("sample-eliquis").clock.countsAsDueSoon).toBe(true);
    expect(byId("sample-ozempic").clock.countsAsWaiting).toBe(true);
    expect(byId("sample-ozempic").clock.dueAt).toBeNull();
    expect(byId("sample-dupixent").appeal.tone).toBe("open");
    expect(byId("sample-entresto").renewal.tone).toBe("soon");
    expect(byId("sample-farxiga").clock.countsAsDueSoon).toBe(true);
    expect(byId("sample-farxiga").clock.detail.toLowerCase()).toContain("pause");
    expect(byId("sample-xarelto").clock.countsAsOverdue).toBe(true);
    const filed = parseIso(byId("sample-xarelto").request.redeterminationRequestedAt)!.getTime();
    expect(byId("sample-xarelto").clock.dueAt!.getTime() - filed).toBe(72 * 3_600_000);
    expect(byId("sample-sumatriptan").clock.countsAsWaiting).toBe(false);
    expect(byId("sample-jardiance").renewal.tone).toBe("ok");
    expect(view[0].highlight).toBe("overdue");
    expect(view.filter((item) => item.remindersDue.length > 0).map((item) => item.request.id)).toContain("sample-ozempic");
    expect(view.some((item) => isActive(item))).toBe(true);
  });
});
