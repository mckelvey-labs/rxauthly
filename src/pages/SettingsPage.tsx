import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useSearchParams } from "react-router-dom";
import type { TemplateId, Timeframes } from "../types";
import { TEMPLATE_IDS } from "../types";
import { requestsToCsv } from "../lib/csv";
import { downloadText, fileStamp } from "../lib/download";
import { LETTER_TOKENS, TEMPLATE_META, defaultTemplates } from "../lib/letters";
import { isSampleRequest } from "../lib/requestModel";
import { useStore } from "../lib/store";
import { CMS_DEFAULTS, defaultTimeframes } from "../lib/timeframes";
import { serializeExport } from "../lib/storage";
import { useNow, useTitle } from "../lib/useNow";
import { Dialog } from "../components/Dialog";

type Pending = null | "clear" | "load-sample" | "remove-sample" | { kind: "import"; raw: string; count: number };

const NUMBER_FIELDS: { key: keyof Timeframes; label: string; hint: string }[] = [
  { key: "standardDecisionHours", label: "Standard coverage determination (hours)", hint: `From receipt of a prior authorization. CMS default ${CMS_DEFAULTS.standardDecisionHours}.` },
  { key: "expeditedDecisionHours", label: "Expedited coverage determination (hours)", hint: `CMS default ${CMS_DEFAULTS.expeditedDecisionHours}. Not the redetermination clock.` },
  { key: "redeterminationFilingDays", label: "Days to request a redetermination", hint: `From the denial notice. CMS default ${CMS_DEFAULTS.redeterminationFilingDays}.` },
  { key: "redeterminationStandardDays", label: "Standard plan redetermination (calendar days)", hint: `From when the plan receives the appeal. CMS default ${CMS_DEFAULTS.redeterminationStandardDays}.` },
  { key: "redeterminationExpeditedHours", label: "Expedited plan redetermination (hours)", hint: `CMS default ${CMS_DEFAULTS.redeterminationExpeditedHours}. This is not the 24-hour coverage-determination clock.` },
  { key: "dueSoonHours", label: "Flag a decision as due soon (hours)", hint: "Office highlight only. Not a CMS rule." },
  { key: "appealAlertDays", label: "Flag the filing window (days left)", hint: "Highlights a denial while the request window is still open and getting short." },
  { key: "renewalAlertDays", label: "Renewal alert (days before expiration)", hint: "Office reminder. Not a CMS decision clock." },
];

function isTemplate(value: string | null): value is TemplateId {
  return Boolean(value && (TEMPLATE_IDS as readonly string[]).includes(value));
}

export function SettingsPage() {
  useTitle("Settings");
  const store = useStore();
  const now = useNow();
  const [params] = useSearchParams();
  const initialTemplate = isTemplate(params.get("template")) ? params.get("template")! : "supporting";
  const [templateId, setTemplateId] = useState<TemplateId>(initialTemplate as TemplateId);
  const [pending, setPending] = useState<Pending>(null);
  const [importError, setImportError] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const { settings, updateSettings, requests } = store;

  useEffect(() => {
    const next = params.get("template");
    if (isTemplate(next)) setTemplateId(next);
  }, [params]);

  function setTime<K extends keyof Timeframes>(key: K, value: Timeframes[K]) {
    updateSettings({ ...settings, timeframes: { ...settings.timeframes, [key]: value } });
  }

  function setTemplate(value: string) {
    updateSettings({ ...settings, templates: { ...settings.templates, [templateId]: value } });
  }

  function insertToken(token: string) {
    const current = settings.templates[templateId];
    const el = areaRef.current;
    if (!el) {
      setTemplate(`${current}${token}`);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? start;
    const next = `${current.slice(0, start)}${token}${current.slice(end)}`;
    setTemplate(next);
    const caret = start + token.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  }

  function onImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      try {
        const data = JSON.parse(raw) as { requests?: unknown };
        const count = Array.isArray(data.requests) ? data.requests.length : 0;
        setImportError("");
        setPending({ kind: "import", raw, count });
      } catch {
        setImportError("That file is not JSON.");
      }
    };
    reader.readAsText(file);
  }

  const sampleCount = requests.filter(isSampleRequest).length;

  return (
    <div className="page settings-page">
      <header className="page-head">
        <p className="kicker">Settings</p>
        <h1>Timeframes, letters, and data</h1>
        <p className="lede">Everything here stays in this browser. RxAuthly is the pharmacy companion to Authly, which covers medical and service prior authorizations.</p>
      </header>

      <section className="section-card" id="privacy">
        <h2>Privacy</h2>
        <p>
          RxAuthly is a workflow aid, not a HIPAA-covered system, and not a covered entity or business associate. It has no account and no server. Do not enter a name, member ID, MBI, Social Security number, address, or date of birth. Initials or an internal ref are enough to run the queue.
        </p>
        <button type="button" className="btn" onClick={store.privacyDismissed ? store.showPrivacy : store.dismissPrivacy}>
          {store.privacyDismissed ? "Show the privacy notice again" : "Hide the privacy notice"}
        </button>
      </section>

      <section className="section-card" id="timeframes">
        <h2>Decision timeframes</h2>
        <div className="prose">
          <p>These defaults follow general CMS Part D rules. They are planning aids, not legal advice, and staff should verify every date.</p>
          <ul>
            <li>A coverage determination, including prior authorization, is generally due 72 hours after the plan receives the request, or 24 hours if it is expedited.</li>
            <li>Formulary, tiering, step-therapy, and quantity-limit exceptions use those same hours, but the clock generally starts when the plan receives the prescriber’s supporting statement.</li>
            <li>A redetermination request is generally due within 65 calendar days of the denial notice. The plan’s decision is generally due 7 calendar days after it receives that request, or 72 hours if expedited.</li>
            <li>An expedited redetermination is not the 24-hour coverage-determination clock. If the plan upholds the denial, Independent Review Entity timeframes are a later step and are not calculated here.</li>
            <li>Medicare Advantage-PD plans generally follow these Part D clocks for Part D drugs. Commercial and Medicaid clocks are plan- and state-specific. This app still applies the numbers below and labels those dates as unverified.</li>
            <li>Part D clocks run on calendar time, including weekends and holidays.</li>
          </ul>
        </div>
        <label className="check-line block-check">
          <input
            type="checkbox"
            checked={settings.timeframes.exceptionFromSupportingStatement}
            onChange={(event) => setTime("exceptionFromSupportingStatement", event.target.checked)}
          />
          <span>Start exception clocks when the prescriber’s supporting statement is received</span>
        </label>
        <div className="settings-grid">
          {NUMBER_FIELDS.map((field) => (
            <NumberField
              key={field.key}
              label={field.label}
              hint={field.hint}
              value={settings.timeframes[field.key] as number}
              onChange={(value) => setTime(field.key, value)}
            />
          ))}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => updateSettings({ ...settings, timeframes: defaultTimeframes() })}
        >
          Restore CMS defaults
        </button>
      </section>

      <section className="section-card" id="templates">
        <h2>Letter templates</h2>
        <p className="hint">Fill tokens from the request. Wrap an optional block as {"{{?token}}"} … {"{{/token}}"} and it is left out when that field is empty. Editing a template does not send anything.</p>
        <div className="template-switch">
          {TEMPLATE_META.map((item) => (
            <button key={item.id} type="button" className={item.id === templateId ? "on" : ""} onClick={() => setTemplateId(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
        <p>{TEMPLATE_META.find((item) => item.id === templateId)?.description}</p>
        <div className="token-row">
          {LETTER_TOKENS.map((item) => (
            <button key={item.token} type="button" className="token" title={item.description} onClick={() => insertToken(item.token)}>
              {item.token}
            </button>
          ))}
        </div>
        <textarea ref={areaRef} className="template-editor" rows={18} value={settings.templates[templateId]} onChange={(event) => setTemplate(event.target.value)} spellCheck={true} />
        <button
          type="button"
          className="btn"
          onClick={() => updateSettings({ ...settings, templates: { ...settings.templates, [templateId]: defaultTemplates()[templateId] } })}
        >
          Restore this letter
        </button>
      </section>

      <section className="section-card" id="data">
        <h2>Export, import, and sample data</h2>
        <p className="hint">JSON includes requests and settings. CSV is the request list, including calculated dates. Nothing is uploaded.</p>
        <div className="inline-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadText(`rxauthly-${fileStamp(now)}.json`, serializeExport({ requests, settings }, now), "application/json")}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => downloadText(`rxauthly-${fileStamp(now)}.csv`, requestsToCsv(requests, settings, now), "text/csv;charset=utf-8")}
          >
            Export CSV
          </button>
          <label className="btn">
            Import JSON
            <input type="file" accept="application/json,.json" className="visually-hidden" onChange={onImportFile} />
          </label>
          <button type="button" className="btn" onClick={() => setPending("load-sample")}>
            Load sample data
          </button>
          <button type="button" className="btn" disabled={sampleCount === 0} onClick={() => setPending("remove-sample")}>
            Clear sample data
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setPending("clear")}>
            Clear all local data
          </button>
        </div>
        {importError ? <p className="field-error">{importError}</p> : null}
      </section>

      {pending === "clear" ? (
        <Dialog title="Clear all local data?" confirmLabel="Clear everything" danger onClose={() => setPending(null)} onConfirm={() => { store.clearAll(); setPending(null); }}>
          <p>This removes every request and restores default timeframes and letter templates. Export JSON first if you want a copy. This cannot be undone from RxAuthly.</p>
        </Dialog>
      ) : null}
      {pending === "load-sample" ? (
        <Dialog title="Load fictional sample cases?" confirmLabel="Load sample data" onClose={() => setPending(null)} onConfirm={() => { store.loadSample(); setPending(null); }}>
          <p>Sample cases are obvious fiction. Loading them replaces any previous sample cases and leaves requests you created. Your letter templates stay as they are.</p>
        </Dialog>
      ) : null}
      {pending === "remove-sample" ? (
        <Dialog title="Clear sample data?" confirmLabel="Remove sample cases" danger onClose={() => setPending(null)} onConfirm={() => { store.removeSample(); setPending(null); }}>
          <p>This removes fictional sample cases, including edits to those cases. Requests you created stay.</p>
        </Dialog>
      ) : null}
      {pending && typeof pending === "object" ? (
        <Dialog
          title="Replace data in this browser?"
          confirmLabel="Import"
          danger
          onClose={() => setPending(null)}
          onConfirm={() => {
            const error = store.importJson(pending.raw);
            setPending(null);
            setImportError(error ?? "");
          }}
        >
          <p>This replaces the {requests.length} requests stored here with {pending.count} from the file, along with any settings in that file.</p>
        </Dialog>
      ) : null}
    </div>
  );
}

function NumberField({ label, hint, value, onChange }: { label: string; hint: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="field">
      <span>{label}</span>
      <input
        inputMode="numeric"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const next = Number(text);
          if (!Number.isInteger(next) || next < 1 || next > 2000) setText(String(value));
          else if (next !== value) onChange(next);
        }}
      />
      <span className="hint">{hint}</span>
    </label>
  );
}
