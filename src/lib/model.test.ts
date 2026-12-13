import { describe, expect, it } from "vitest";
import { checklistFor } from "./checklists";
import { requestsToCsv } from "./csv";
import { fromLocalInput, toLocalInput } from "./dates";
import { fillTemplate } from "./letters";
import { letterPdfBytes } from "./pdf";
import { identifierBlocksSave, identifierWarning } from "./phi";
import { buildSample } from "./sample";
import { defaultSettings } from "./settings";
import { parseImport, serializeExport } from "./storage";

const now = new Date(2026, 11, 13, 15, 0, 0);

describe("letters, checklist, csv, and import", () => {
  const settings = defaultSettings();
  const ozempic = buildSample(now).find((item) => item.id === "sample-ozempic")!;

  it("fills the exception letter without leaving tokens", () => {
    const text = fillTemplate(settings.templates.exception, ozempic, now);
    expect(text).toContain("J.M.");
    expect(text).toContain("Ozempic");
    expect(text).toContain("metformin");
    expect(text).toContain("less effective");
    expect(text).toContain("adverse effects");
    expect(text).not.toContain("Current tier");
    expect(text).not.toMatch(/\{\{/);
    const farxiga = buildSample(now).find((item) => item.id === "sample-farxiga")!;
    const tiered = fillTemplate(settings.templates.exception, farxiga, now);
    expect(tiered).toContain("Tier 3");
    expect(tiered).toContain("Tier 2");
  });

  it("fills an expedited jeopardy sentence and an appeal letter", () => {
    const eliquis = buildSample(now).find((item) => item.id === "sample-eliquis")!;
    const supporting = fillTemplate(settings.templates.supporting, eliquis, now);
    expect(supporting).toContain("seriously jeopardize");
    const dupixent = buildSample(now).find((item) => item.id === "sample-dupixent")!;
    const appeal = fillTemplate(settings.templates.appeal, dupixent, now);
    expect(appeal).toContain("65 calendar days");
    expect(appeal).toContain("72 hours");
    expect(appeal).toContain("Independent Review Entity");
    expect(appeal).not.toMatch(/\{\{/);
  });

  it("tailors the formulary checklist to the supporting statement", () => {
    const items = checklistFor("formulary-exception", "expedited");
    expect(items.some((item) => /less effective|adverse effects/i.test(`${item.label} ${item.hint}`))).toBe(true);
    expect(items.some((item) => item.id === "expedited-jeopardy")).toBe(true);
    expect(checklistFor("prior-auth", "standard").some((item) => item.id === "statement-received")).toBe(false);
    expect(checklistFor("quantity-limit-exception", "standard").some((item) => item.id === "quantity-compare")).toBe(true);
  });

  it("escapes csv formulas and quotes", () => {
    const nasty = { ...ozempic, drugName: '=HYPERLINK("http://example.test")', clinicalNotes: 'He said "sample"' };
    const csv = requestsToCsv([nasty], settings, now);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK`);
    expect(csv).toContain('"He said ""sample"""');
  });

  it("round-trips an export and rejects other files", () => {
    const sample = buildSample(now);
    const raw = serializeExport({ requests: sample, settings }, now);
    const parsed = parseImport(raw, defaultSettings());
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.requests).toHaveLength(sample.length);
      expect(parsed.requests[0].drugName).toBe(sample[0].drugName);
      expect(parsed.settings.timeframes.standardDecisionHours).toBe(72);
    }
    expect(parseImport("{}", defaultSettings()).ok).toBe(false);
    expect(parseImport('{"app":"other","version":1,"requests":[]}', defaultSettings()).ok).toBe(false);
    expect(parseImport("not json", defaultSettings()).ok).toBe(false);
    const empty = parseImport('{"app":"rxauthly","version":1,"requests":[]}', settings);
    expect(empty.ok).toBe(true);
  });

  it("builds a pdf", () => {
    const bytes = letterPdfBytes("Test letter", "Hello from RxAuthly.\nSecond line.");
    expect(bytes.byteLength).toBeGreaterThan(500);
    expect(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])).toBe("%PDF");
  });

  it("warns on names and blocks SSNs", () => {
    expect(identifierWarning("A.R.")).toBeNull();
    expect(identifierWarning("REF-1042")).toBeNull();
    expect(identifierWarning("Jane Patient")).toMatch(/full name/i);
    expect(identifierBlocksSave("123-45-6789")).toBe(true);
    expect(identifierBlocksSave("REF-1042")).toBe(false);
  });

  it("round-trips datetime-local values at minute precision", () => {
    const iso = new Date(2026, 5, 15, 14, 30, 0).toISOString();
    expect(fromLocalInput(toLocalInput(iso))).toBe(new Date(2026, 5, 15, 14, 30, 0).toISOString());
  });
});
