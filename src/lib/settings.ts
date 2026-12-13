import type { Settings } from "../types";
import { defaultTemplates } from "./letters";
import { defaultTimeframes, normalizeTimeframes } from "./timeframes";

export function defaultSettings(): Settings {
  return {
    timeframes: defaultTimeframes(),
    templates: defaultTemplates(),
  };
}

export function normalizeSettings(value: unknown): Settings {
  const defaults = defaultSettings();
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const templates = source.templates && typeof source.templates === "object" ? (source.templates as Record<string, unknown>) : {};
  const pick = (key: keyof Settings["templates"]) =>
    typeof templates[key] === "string" && templates[key].trim() ? templates[key] : defaults.templates[key];
  return {
    timeframes: normalizeTimeframes(source.timeframes),
    templates: {
      supporting: pick("supporting"),
      exception: pick("exception"),
      appeal: pick("appeal"),
    },
  };
}
