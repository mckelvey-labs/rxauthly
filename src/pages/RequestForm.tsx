import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { PaRequest, PlanType, RequestType, Status, Urgency } from "../types";
import { PLAN_TYPES, REQUEST_TYPES, STATUSES, URGENCIES } from "../types";
import { fromLocalInput, toLocalInput } from "../lib/dates";
import { PLAN_LABEL, REQUEST_BLURB, REQUEST_LABEL, STATUS_LABEL, urgencyLabel } from "../lib/labels";
import { identifierBlocksSave, identifierWarning } from "../lib/phi";
import { blankRequest, cleanRequest, ndcWarning } from "../lib/requestModel";
import { useStore } from "../lib/store";
import { useTitle } from "../lib/useNow";

export function NewRequest() {
  const [initial] = useState(() => blankRequest());
  return <RequestForm initial={initial} mode="new" />;
}

export function EditRequest() {
  const { id } = useParams();
  const { requests } = useStore();
  const found = requests.find((item) => item.id === id);
  if (!found) {
    return (
      <div className="empty">
        <h1>That request is not in this browser</h1>
        <Link to="/" className="btn btn-primary">
          Back to dashboard
        </Link>
      </div>
    );
  }
  return <RequestForm key={found.id} initial={found} mode="edit" />;
}

function RequestForm({ initial, mode }: { initial: PaRequest; mode: "new" | "edit" }) {
  const navigate = useNavigate();
  const { saveRequest } = useStore();
  const [draft, setDraft] = useState(() => structuredClone(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  useTitle(mode === "new" ? "New request" : `Edit ${initial.drugName || "request"}`);
  const nameWarning = identifierWarning(draft.patientRef);
  const ndcHint = ndcWarning(draft.ndc);

  function set<K extends keyof PaRequest>(key: K, value: PaRequest[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next = cleanRequest(draft);
    const nextErrors: Record<string, string> = {};
    if (!next.patientRef) nextErrors.patientRef = "Enter initials or an internal ref.";
    else if (identifierBlocksSave(next.patientRef)) nextErrors.patientRef = identifierWarning(next.patientRef) ?? "Use initials or an internal ref.";
    if (!next.drugName) nextErrors.drugName = "Enter the drug name.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    flushSync(() => saveRequest(next));
    navigate(`/requests/${next.id}`);
  }

  const showLimit = draft.requestType === "quantity-limit-exception" || draft.planLimit !== "";
  const showTier = draft.requestType === "tiering-exception" || draft.currentTier !== "" || draft.requestedTier !== "";
  const showStep = draft.requestType === "step-therapy-exception" || draft.stepRequirement !== "";

  return (
    <form className="page form-page" onSubmit={onSubmit} autoComplete="off">
      <header className="page-head">
        <p className="kicker">{mode === "new" ? "New request" : "Edit intake"}</p>
        <h1>{mode === "new" ? "Open a request" : draft.drugName || "Edit request"}</h1>
        <p className="lede">Use initials or an internal ref. Do not enter a name, member ID, MBI, SSN, address, or date of birth. Tried medications, alternatives, calls, and reminders are added on the request after you save.</p>
      </header>

      <fieldset>
        <legend>Enrollee and plan</legend>
        <div className="form-grid two">
          <label className="field">
            <span>Initials or internal ref</span>
            <input
              value={draft.patientRef}
              onChange={(event) => {
                set("patientRef", event.target.value);
                setErrors((current) => ({ ...current, patientRef: "" }));
              }}
              placeholder="A.R. or REF-1042"
              aria-invalid={Boolean(errors.patientRef)}
            />
            {errors.patientRef ? <span className="field-error">{errors.patientRef}</span> : nameWarning ? <span className="field-warn">{nameWarning}</span> : <span className="hint">This is the only patient identifier RxAuthly should hold.</span>}
          </label>
          <label className="field">
            <span>Case or auth number</span>
            <input value={draft.caseNumber} onChange={(event) => set("caseNumber", event.target.value)} placeholder="Optional plan reference" />
            <span className="hint">A plan case number is fine. A member ID is not.</span>
          </label>
          <div className="span-2">
            <span className="group-label">Plan type</span>
            <div className="choice-grid">
              {PLAN_TYPES.map((plan) => (
                <label key={plan} className={draft.planType === plan ? "choice on" : "choice"}>
                  <input type="radio" name="planType" value={plan} checked={draft.planType === plan} onChange={() => set("planType", plan as PlanType)} />
                  <span>{PLAN_LABEL[plan]}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="field span-2">
            <span>Plan name</span>
            <input value={draft.planName} onChange={(event) => set("planName", event.target.value)} placeholder="Northwind Sample PDP" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Request</legend>
        <span className="group-label">Request type</span>
        <div className="choice-grid choices-stack">
          {REQUEST_TYPES.map((type) => (
            <label key={type} className={draft.requestType === type ? "choice on" : "choice"}>
              <input type="radio" name="requestType" value={type} checked={draft.requestType === type} onChange={() => set("requestType", type as RequestType)} />
              <span>
                <strong>{REQUEST_LABEL[type]}</strong>
                <span className="hint">{REQUEST_BLURB[type]}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="form-grid two tight">
          <div>
            <span className="group-label">Urgency</span>
            <div className="choice-grid">
              {URGENCIES.map((item) => (
                <label key={item} className={draft.urgency === item ? "choice on" : "choice"}>
                  <input type="radio" name="urgency" value={item} checked={draft.urgency === item} onChange={() => set("urgency", item as Urgency)} />
                  <span>{urgencyLabel(item)}</span>
                </label>
              ))}
            </div>
            <p className="hint">Expedited means delay would seriously jeopardize life, health, or the ability to regain maximum function. A Part D expedited coverage determination is generally 24 hours. An expedited redetermination is generally 72 hours.</p>
          </div>
          <label className="field">
            <span>Status</span>
            <select value={draft.status} onChange={(event) => set("status", event.target.value as Status)}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Drug</legend>
        <div className="form-grid two">
          <label className="field">
            <span>Drug name</span>
            <input list="drug-names" value={draft.drugName} onChange={(event) => set("drugName", event.target.value)} placeholder="Eliquis (apixaban)" aria-invalid={Boolean(errors.drugName)} />
            {errors.drugName ? <span className="field-error">{errors.drugName}</span> : null}
          </label>
          <label className="field">
            <span>Strength</span>
            <input value={draft.strength} onChange={(event) => set("strength", event.target.value)} placeholder="5 mg" />
          </label>
          <label className="field">
            <span>Dosage form</span>
            <input list="dosage-forms" value={draft.dosageForm} onChange={(event) => set("dosageForm", event.target.value)} placeholder="tablet" />
          </label>
          <label className="field">
            <span>Quantity</span>
            <input value={draft.quantity} onChange={(event) => set("quantity", event.target.value)} placeholder="60" />
          </label>
          <label className="field">
            <span>Days' supply</span>
            <input value={draft.daysSupply} onChange={(event) => set("daysSupply", event.target.value)} placeholder="30" />
          </label>
          <label className="field">
            <span>NDC</span>
            <input value={draft.ndc} onChange={(event) => set("ndc", event.target.value)} placeholder="Optional" />
            {ndcHint ? <span className="hint">{ndcHint}</span> : <span className="hint">Optional. 10-digit label or 11-digit billing format.</span>}
          </label>
        </div>
        <datalist id="drug-names">
          {["Eliquis (apixaban)", "Ozempic (semaglutide)", "Jardiance (empagliflozin)", "Farxiga (dapagliflozin)", "Entresto (sacubitril/valsartan)", "Humira (adalimumab)", "Dupixent (dupilumab)", "Xarelto (rivaroxaban)", "sumatriptan"].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <datalist id="dosage-forms">
          {["tablet", "capsule", "pen-injector", "prefilled syringe", "inhalation powder", "solution", "cream", "ointment", "patch"].map((form) => (
            <option key={form} value={form} />
          ))}
        </datalist>
      </fieldset>

      <fieldset>
        <legend>Prescriber and pharmacy</legend>
        <div className="form-grid two">
          <label className="field">
            <span>Prescriber</span>
            <input value={draft.prescriber} onChange={(event) => set("prescriber", event.target.value)} placeholder="Dr. Avery Sample" />
          </label>
          <label className="field">
            <span>NPI</span>
            <input value={draft.prescriberNpi} onChange={(event) => set("prescriberNpi", event.target.value)} placeholder="Optional" />
          </label>
          <label className="field span-2">
            <span>Pharmacy</span>
            <input value={draft.pharmacy} onChange={(event) => set("pharmacy", event.target.value)} placeholder="Sample Corner Pharmacy" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Dates</legend>
        <div className="form-grid two">
          <label className="field">
            <span>Plan received the request</span>
            <input type="datetime-local" value={toLocalInput(draft.receivedAt)} onChange={(event) => set("receivedAt", fromLocalInput(event.target.value))} />
            <span className="hint">For a prior authorization, the CMS clock starts at receipt. Drafts are projections until the plan has the request.</span>
          </label>
          <label className="field">
            <span>Plan received the supporting statement</span>
            <input type="datetime-local" value={toLocalInput(draft.supportingStatementAt)} onChange={(event) => set("supportingStatementAt", fromLocalInput(event.target.value))} />
            <span className="hint">Exception clocks generally start here, not when the office opened the file.</span>
          </label>
          <label className="field">
            <span>Denial notice date</span>
            <input type="date" value={draft.denialNoticeDate} onChange={(event) => set("denialNoticeDate", event.target.value)} />
          </label>
          <label className="field">
            <span>Plan received the redetermination</span>
            <input type="datetime-local" value={toLocalInput(draft.redeterminationRequestedAt)} onChange={(event) => set("redeterminationRequestedAt", fromLocalInput(event.target.value))} />
          </label>
          <label className="field">
            <span>Approval expires</span>
            <input type="date" value={draft.approvalExpires} onChange={(event) => set("approvalExpires", event.target.value)} />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Clinical</legend>
        <div className="form-grid two">
          <label className="field">
            <span>ICD-10-CM</span>
            <input value={draft.diagnosisCode} onChange={(event) => set("diagnosisCode", event.target.value)} placeholder="E11.65" />
          </label>
          <label className="field">
            <span>Diagnosis</span>
            <input value={draft.diagnosis} onChange={(event) => set("diagnosis", event.target.value)} placeholder="Type 2 diabetes with hyperglycemia" />
          </label>
          <label className="field span-2">
            <span>Clinical rationale</span>
            <textarea rows={4} value={draft.clinicalNotes} onChange={(event) => set("clinicalNotes", event.target.value)} />
          </label>
          <label className="field">
            <span>Labs and findings</span>
            <textarea rows={3} value={draft.labs} onChange={(event) => set("labs", event.target.value)} />
          </label>
          <label className="field">
            <span>Allergies</span>
            <textarea rows={3} value={draft.allergies} onChange={(event) => set("allergies", event.target.value)} />
          </label>
          {showStep ? (
            <label className="field span-2">
              <span>Plan step requirement</span>
              <textarea rows={2} value={draft.stepRequirement} onChange={(event) => set("stepRequirement", event.target.value)} placeholder="What the plan says must be tried first" />
            </label>
          ) : null}
          {showLimit ? (
            <label className="field span-2">
              <span>Plan quantity limit</span>
              <input value={draft.planLimit} onChange={(event) => set("planLimit", event.target.value)} placeholder="9 tablets per 30 days" />
            </label>
          ) : null}
          {showTier ? (
            <>
              <label className="field">
                <span>Current tier</span>
                <input value={draft.currentTier} onChange={(event) => set("currentTier", event.target.value)} placeholder="Tier 3" />
              </label>
              <label className="field">
                <span>Requested tier</span>
                <input value={draft.requestedTier} onChange={(event) => set("requestedTier", event.target.value)} placeholder="Tier 2" />
              </label>
            </>
          ) : null}
        </div>
      </fieldset>

      <div className="savebar">
        <Link to={mode === "new" ? "/" : `/requests/${draft.id}`} className="btn">
          Cancel
        </Link>
        <button type="submit" className="btn btn-primary">
          Save request
        </button>
      </div>
    </form>
  );
}
