import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { STATUSES } from "../types";
import type { PaRequest, Status } from "../types";
import { checklistFor, itemOnFile } from "../lib/checklists";
import { appealWindow, decisionClock, renewalInfo } from "../lib/deadlines";
import { formatDateTime, fromLocalInput, toLocalInput } from "../lib/dates";
import { PLAN_LABEL, REQUEST_LABEL, STATUS_LABEL, isExceptionType, urgencyLabel } from "../lib/labels";
import { suggestedTemplate, TEMPLATE_META } from "../lib/letters";
import { useStore } from "../lib/store";
import { useNow, useTitle } from "../lib/useNow";
import { AlternativeEditor, ContactEditor, ReminderEditor, TriedEditor } from "../components/Editors";
import { Dialog } from "../components/Dialog";

export function RequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const now = useNow();
  const { requests, settings, patchRequest, deleteRequest } = useStore();
  const request = requests.find((item) => item.id === id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useTitle(request ? request.drugName : "Request");

  if (!request) {
    return (
      <div className="empty">
        <h1>That request is not in this browser</h1>
        <Link to="/" className="btn btn-primary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const clock = decisionClock(request, settings, now);
  const appeal = appealWindow(request, settings, now);
  const renewal = renewalInfo(request, settings, now);
  const items = checklistFor(request.requestType, request.urgency);
  const confirmed = items.filter((item) => request.checklist[item.id]).length;
  const onFile = items.filter((item) => itemOnFile(request, item.id)).length;
  const suggested = suggestedTemplate(request);
  const leadRenewal = (renewal.tone === "soon" || renewal.tone === "expired") && !clock.dueAt;

  const file = request;
  function patch(partial: Partial<PaRequest>) {
    patchRequest(file.id, (current) => ({ ...current, ...partial }));
  }

  const tone = leadRenewal ? (renewal.tone === "expired" ? "overdue" : "renewal") : clock.tone;

  return (
    <div className="page detail">
      <Link to="/" className="back-link">
        ← Dashboard
      </Link>
      <header className="detail-head">
        <div>
          <p className="kicker">
            {REQUEST_LABEL[request.requestType]} · {urgencyLabel(request.urgency)} · {PLAN_LABEL[request.planType]}
          </p>
          <h1>
            {request.drugName} <span className="quiet">{request.strength}</span>
          </h1>
          <p className="lede">
            <span className="mono">{request.patientRef}</span>
            {request.caseNumber ? ` · Case ${request.caseNumber}` : ""} · {request.dosageForm || "Form not recorded"} · Qty {request.quantity || "—"} · {request.daysSupply || "—"} days
          </p>
        </div>
        <div className="detail-actions">
          <label className="field">
            <span>Status</span>
            <select value={request.status} onChange={(event) => patch({ status: event.target.value as Status })}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <Link to={`/requests/${request.id}/edit`} className="btn">
            Edit intake
          </Link>
        </div>
      </header>

      <ul className="facts">
        <li>
          <span>Prescriber</span>
          <strong>{request.prescriber || "Not recorded"}</strong>
        </li>
        <li>
          <span>Pharmacy</span>
          <strong>{request.pharmacy || "Not recorded"}</strong>
        </li>
        <li>
          <span>Plan</span>
          <strong>{request.planName || PLAN_LABEL[request.planType]}</strong>
        </li>
        <li>
          <span>NDC</span>
          <strong className="mono">{request.ndc || "—"}</strong>
        </li>
        <li>
          <span>Diagnosis</span>
          <strong>
            {request.diagnosisCode ? `${request.diagnosisCode} ${request.diagnosis}` : "Not recorded"}
          </strong>
        </li>
      </ul>

      <section className={`deadline tone-${tone}`} data-testid="deadline-card">
        <p className="kicker">Deadline</p>
        {leadRenewal ? (
          <>
            <h2>{renewal.short}</h2>
            <p>{renewal.detail}</p>
          </>
        ) : (
          <>
            <h2>{clock.dueAt ? clock.short : clock.title}</h2>
            {clock.dueAt ? <p className="due-abs">{formatDateTime(clock.dueAt.toISOString())}</p> : null}
            <p>{clock.detail}</p>
          </>
        )}
        {!leadRenewal && renewal.tone !== "none" && renewal.short ? (
          <div className="subclock">
            <h3>{renewal.title}</h3>
            <p>{renewal.detail}</p>
          </div>
        ) : null}
        {leadRenewal ? (
          <div className="subclock">
            <h3>{clock.title}</h3>
            <p>{clock.detail}</p>
          </div>
        ) : null}
        {appeal.tone !== "none" ? (
          <div className="subclock">
            <h3>{appeal.title}</h3>
            <p>{appeal.detail}</p>
          </div>
        ) : null}
        <p className="basis">{clock.basis}</p>
        <details className="date-edit">
          <summary>Edit dates</summary>
          <div className="form-grid two">
            <DateTimeField label="Plan received the request" value={request.receivedAt} onChange={(receivedAt) => patch({ receivedAt })} hint="Coverage-determination clock starts here for a prior authorization." />
            <DateTimeField
              label="Plan received the supporting statement"
              value={request.supportingStatementAt}
              onChange={(supportingStatementAt) => patch({ supportingStatementAt })}
              hint={isExceptionType(request.requestType) ? "Exception clocks generally start here." : "Optional for a plain prior authorization."}
            />
            <label className="field">
              <span>Denial notice date</span>
              <input type="date" value={request.denialNoticeDate} onChange={(event) => patch({ denialNoticeDate: event.target.value })} />
              <span className="hint">Starts the general 65-day redetermination window.</span>
            </label>
            <DateTimeField label="Plan received the redetermination" value={request.redeterminationRequestedAt} onChange={(redeterminationRequestedAt) => patch({ redeterminationRequestedAt })} hint="Starts the 7-day or 72-hour plan decision clock." />
            <label className="field">
              <span>Approval expires</span>
              <input type="date" value={request.approvalExpires} onChange={(event) => patch({ approvalExpires: event.target.value })} />
              <span className="hint">Renewal alert uses this date. It is not a CMS decision clock.</span>
            </label>
          </div>
        </details>
      </section>

      <div data-testid="clinical-block">
        <section className="section-card" data-testid="checklist">
          <div className="section-head">
            <h2>Documentation checklist</h2>
            <p className="meta">
              {confirmed} of {items.length} confirmed · {onFile} on file
            </p>
          </div>
          <p className="hint">Tailored to a {REQUEST_LABEL[request.requestType].toLowerCase()}. “On file” means the field is filled. Check an item when someone has actually reviewed it.</p>
          <ul className="check-list">
            {items.map((item) => {
              const checked = Boolean(request.checklist[item.id]);
              return (
                <li key={item.id}>
                  <label className="check-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => patch({ checklist: { ...request.checklist, [item.id]: !checked } })}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <span className="hint">{item.hint}</span>
                    </span>
                  </label>
                  {itemOnFile(request, item.id) ? <span className="chip">On file</span> : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="section-card">
          <div className="section-head">
            <h2>Tried and failed medications</h2>
            <p className="meta">Step-therapy history</p>
          </div>
          <p className="hint">Record each drug with dates, how long it was used, and whether it was ineffective, caused an adverse effect, or was contraindicated.</p>
          <TriedEditor items={request.triedMedications} onChange={(triedMedications) => patch({ triedMedications })} />
        </section>
      </div>

      <section className="section-card">
        <div className="section-head">
          <h2>Formulary alternatives</h2>
        </div>
        <p className="hint">What the plan suggested, and whether each one was tried.</p>
        <AlternativeEditor items={request.alternatives} onChange={(alternatives) => patch({ alternatives })} />
      </section>

      <section className="section-card prose-grid">
        <div>
          <h2>Clinical rationale</h2>
          <p className="prose">{request.clinicalNotes || "None recorded."}</p>
        </div>
        <div>
          <h2>Labs</h2>
          <p className="prose">{request.labs || "None recorded."}</p>
          <h2>Allergies</h2>
          <p className="prose">{request.allergies || "None recorded."}</p>
          {request.stepRequirement ? (
            <>
              <h2>Step requirement</h2>
              <p className="prose">{request.stepRequirement}</p>
            </>
          ) : null}
          {request.planLimit ? (
            <>
              <h2>Plan quantity limit</h2>
              <p className="prose">{request.planLimit}</p>
            </>
          ) : null}
          {request.currentTier || request.requestedTier ? (
            <>
              <h2>Tier</h2>
              <p className="prose">
                {request.currentTier || "Current tier not recorded"} → {request.requestedTier || "Requested tier not recorded"}
              </p>
            </>
          ) : null}
        </div>
      </section>

      <section className="section-card">
        <h2>Calls and notes</h2>
        <ContactEditor items={request.contacts} onChange={(contacts) => patch({ contacts })} />
      </section>

      <section className="section-card">
        <h2>Follow-up reminders</h2>
        <ReminderEditor items={request.reminders} onChange={(reminders) => patch({ reminders })} />
      </section>

      <section className="section-card">
        <h2>Letters</h2>
        <p className="hint">Templates fill from this request. Nothing is sent. Review the draft before anyone signs it.</p>
        <div className="letter-links">
          {TEMPLATE_META.map((template) => (
            <Link key={template.id} to={`/requests/${request.id}/letter/${template.id}`} className={template.id === suggested ? "letter-link suggested" : "letter-link"}>
              <strong>{template.name}</strong>
              <span>{template.description}</span>
              {template.id === suggested ? <em>Suggested for this request</em> : null}
            </Link>
          ))}
        </div>
      </section>

      <section className="section-card danger-zone">
        <h2>Remove request</h2>
        <p className="hint">This deletes the request from this browser only.</p>
        <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
          Delete request
        </button>
      </section>

      {confirmDelete ? (
        <Dialog
          title="Delete this request?"
          confirmLabel="Delete"
          danger
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteRequest(request.id);
            navigate("/");
          }}
        >
          <p>
            {request.drugName} for {request.patientRef} will be removed from this browser. Export a JSON backup first if you might need it.
          </p>
        </Dialog>
      ) : null}
    </div>
  );
}

function DateTimeField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="datetime-local" value={toLocalInput(value)} onChange={(event) => onChange(fromLocalInput(event.target.value))} />
      <span className="hint">{hint}</span>
    </label>
  );
}
