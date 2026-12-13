import { useState } from "react";
import type { Alternative, ContactEntry, Reminder, TriedMedication, TriedOutcome } from "../types";
import { TRIED_OUTCOMES } from "../types";
import { formatDateOnly, formatDateTime, fromLocalInput, toLocalInput } from "../lib/dates";
import { OUTCOME_LABEL } from "../lib/labels";
import { blankAlternative, blankContact, blankReminder, blankTried, uid } from "../lib/requestModel";

function AddButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" className="btn" onClick={onClick}>
      {children}
    </button>
  );
}

export function TriedEditor({ items, onChange }: { items: TriedMedication[]; onChange: (items: TriedMedication[]) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TriedMedication>(() => blankTried());
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  function add() {
    if (!draft.name.trim()) {
      setError("Enter the medication name.");
      return;
    }
    onChange([...items, { ...draft, id: uid("med"), name: draft.name.trim() }]);
    setDraft(blankTried());
    setError("");
    setOpen(false);
  }

  return (
    <div>
      {items.length === 0 ? <p className="muted">No prior medications recorded yet.</p> : null}
      <ol className="timeline" data-testid="step-history">
        {items.map((item) => (
          <li key={item.id}>
            <div className="tl-rail" aria-hidden="true">
              <span />
            </div>
            <div className="tl-body">
              {editing === item.id ? (
                <TriedFields
                  value={item}
                  onChange={(next) => onChange(items.map((entry) => (entry.id === item.id ? next : entry)))}
                />
              ) : (
                <>
                  <div className="tl-head">
                    <strong>{item.name}</strong>
                    <span className={`outcome outcome-${item.outcome}`}>{OUTCOME_LABEL[item.outcome]}</span>
                  </div>
                  <p className="meta">
                    {[item.startDate, item.endDate].filter(Boolean).join(" – ") || "Dates not recorded"}
                    {item.duration ? ` · ${item.duration}` : ""}
                  </p>
                  {item.detail ? <p>{item.detail}</p> : null}
                </>
              )}
              <div className="inline-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(editing === item.id ? null : item.id)}>
                  {editing === item.id ? "Done" : "Edit"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}>
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      {open ? (
        <div className="add-box">
          <TriedFields value={draft} onChange={setDraft} />
          {error ? <p className="field-error">{error}</p> : null}
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={add}>
              Add to history
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <AddButton onClick={() => setOpen(true)}>Add tried medication</AddButton>
      )}
    </div>
  );
}

function TriedFields({ value, onChange }: { value: TriedMedication; onChange: (value: TriedMedication) => void }) {
  return (
    <div className="form-grid two">
      <label className="field span-2">
        <span>Medication</span>
        <input value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} />
      </label>
      <label className="field">
        <span>Start</span>
        <input type="date" value={value.startDate} onChange={(event) => onChange({ ...value, startDate: event.target.value })} />
      </label>
      <label className="field">
        <span>End</span>
        <input type="date" value={value.endDate} onChange={(event) => onChange({ ...value, endDate: event.target.value })} />
      </label>
      <label className="field">
        <span>Duration</span>
        <input value={value.duration} placeholder="3 months" onChange={(event) => onChange({ ...value, duration: event.target.value })} />
      </label>
      <label className="field">
        <span>Outcome</span>
        <select value={value.outcome} onChange={(event) => onChange({ ...value, outcome: event.target.value as TriedOutcome })}>
          {TRIED_OUTCOMES.map((outcome) => (
            <option key={outcome} value={outcome}>
              {OUTCOME_LABEL[outcome]}
            </option>
          ))}
        </select>
      </label>
      <label className="field span-2">
        <span>What happened</span>
        <textarea rows={2} value={value.detail} onChange={(event) => onChange({ ...value, detail: event.target.value })} />
      </label>
    </div>
  );
}

export function AlternativeEditor({ items, onChange }: { items: Alternative[]; onChange: (items: Alternative[]) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Alternative>(() => blankAlternative());
  const [error, setError] = useState("");

  function add() {
    if (!draft.name.trim()) {
      setError("Enter the alternative the plan suggested.");
      return;
    }
    onChange([...items, { ...draft, id: uid("alt"), name: draft.name.trim() }]);
    setDraft(blankAlternative());
    setError("");
    setOpen(false);
  }

  return (
    <div>
      {items.length === 0 ? <p className="muted">No plan-suggested alternatives recorded yet.</p> : null}
      <ul className="plain-list">
        {items.map((item) => (
          <li key={item.id} className="alt-row">
            <label className="check-line">
              <input
                type="checkbox"
                checked={item.tried}
                onChange={(event) => onChange(items.map((entry) => (entry.id === item.id ? { ...entry, tried: event.target.checked } : entry)))}
              />
              <span>{item.tried ? "Tried" : "Not tried"}</span>
            </label>
            <div className="grow">
              <input
                aria-label={`Alternative ${item.name}`}
                value={item.name}
                onChange={(event) => onChange(items.map((entry) => (entry.id === item.id ? { ...entry, name: event.target.value } : entry)))}
              />
              <input
                aria-label={`Notes for ${item.name}`}
                placeholder="Why it was tried, or why it was not"
                value={item.notes}
                onChange={(event) => onChange(items.map((entry) => (entry.id === item.id ? { ...entry, notes: event.target.value } : entry)))}
              />
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <div className="add-box">
          <div className="form-grid two">
            <label className="field span-2">
              <span>Alternative the plan suggested</span>
              <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label className="check-line">
              <input type="checkbox" checked={draft.tried} onChange={(event) => setDraft({ ...draft, tried: event.target.checked })} />
              <span>Already tried</span>
            </label>
            <label className="field span-2">
              <span>Notes</span>
              <input value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </label>
          </div>
          {error ? <p className="field-error">{error}</p> : null}
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={add}>
              Add alternative
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <AddButton onClick={() => setOpen(true)}>Add plan alternative</AddButton>
      )}
    </div>
  );
}

export function ContactEditor({ items, onChange }: { items: ContactEntry[]; onChange: (items: ContactEntry[]) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ContactEntry>(() => blankContact());
  const [error, setError] = useState("");
  const ordered = [...items].reverse();

  function add() {
    if (!draft.contact.trim() && !draft.notes.trim()) {
      setError("Enter who you spoke with or a note.");
      return;
    }
    onChange([...items, { ...draft, id: uid("call") }]);
    setDraft(blankContact());
    setError("");
    setOpen(false);
  }

  return (
    <div>
      {ordered.length === 0 ? <p className="muted">No calls or notes yet.</p> : null}
      <ul className="plain-list log" data-testid="call-log">
        {ordered.map((item) => (
          <li key={item.id}>
            <div className="log-head">
              <strong>{item.contact || "Note"}</strong>
              <time>{item.at ? formatDateTime(item.at) : "Time not recorded"}</time>
            </div>
            {item.referenceNumber ? <p className="mono">Ref {item.referenceNumber}</p> : null}
            {item.notes ? <p>{item.notes}</p> : null}
            <button type="button" className="btn btn-ghost" onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <div className="add-box">
          <div className="form-grid two">
            <label className="field">
              <span>When</span>
              <input type="datetime-local" value={toLocalInput(draft.at)} onChange={(event) => setDraft({ ...draft, at: fromLocalInput(event.target.value) })} />
            </label>
            <label className="field">
              <span>Who</span>
              <input value={draft.contact} placeholder="Plan PA desk, pharmacy" onChange={(event) => setDraft({ ...draft, contact: event.target.value })} />
            </label>
            <label className="field">
              <span>Reference number</span>
              <input value={draft.referenceNumber} onChange={(event) => setDraft({ ...draft, referenceNumber: event.target.value })} />
            </label>
            <label className="field span-2">
              <span>Note</span>
              <textarea rows={2} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </label>
          </div>
          {error ? <p className="field-error">{error}</p> : null}
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={add}>
              Add to log
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <AddButton onClick={() => setOpen(true)}>Add call or note</AddButton>
      )}
    </div>
  );
}

export function ReminderEditor({ items, onChange }: { items: Reminder[]; onChange: (items: Reminder[]) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Reminder>(() => blankReminder());
  const [error, setError] = useState("");

  function add() {
    if (!draft.note.trim()) {
      setError("Enter what to follow up on.");
      return;
    }
    onChange([...items, { ...draft, id: uid("rem"), note: draft.note.trim() }]);
    setDraft(blankReminder());
    setError("");
    setOpen(false);
  }

  return (
    <div>
      {items.length === 0 ? <p className="muted">No reminders yet.</p> : null}
      <ul className="plain-list">
        {items.map((item) => (
          <li key={item.id} className={item.done ? "reminder done" : "reminder"}>
            <label className="check-line">
              <input
                type="checkbox"
                checked={item.done}
                onChange={(event) => onChange(items.map((entry) => (entry.id === item.id ? { ...entry, done: event.target.checked } : entry)))}
              />
              <span className="visually-hidden">Done</span>
            </label>
            <div className="grow">
              <strong>{item.note}</strong>
              <p className="meta">{item.due ? formatDateOnly(item.due) : "No date"}</p>
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <div className="add-box">
          <div className="form-grid two">
            <label className="field">
              <span>Due</span>
              <input type="date" value={draft.due} onChange={(event) => setDraft({ ...draft, due: event.target.value })} />
            </label>
            <label className="field span-2">
              <span>Follow-up</span>
              <input value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
            </label>
          </div>
          {error ? <p className="field-error">{error}</p> : null}
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={add}>
              Add reminder
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <AddButton onClick={() => setOpen(true)}>Add reminder</AddButton>
      )}
    </div>
  );
}
