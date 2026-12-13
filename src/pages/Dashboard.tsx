import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { PlanType, RequestType, Status, Urgency } from "../types";
import { PLAN_TYPES, REQUEST_TYPES, STATUSES, URGENCIES } from "../types";
import type { DecoratedRequest, Highlight } from "../lib/deadlines";
import { decorateAll, isActive, isAppealOpen, isDueSoon, isOverdue, isRenewalAlert, isWaiting, queueLine } from "../lib/deadlines";
import { formatDateOnly } from "../lib/dates";
import { PLAN_LABEL, REQUEST_LABEL, STATUS_LABEL, urgencyLabel } from "../lib/labels";
import { searchText } from "../lib/requestModel";
import { useStore } from "../lib/store";
import { useNow, useTitle } from "../lib/useNow";

type Flag = "all" | "overdue" | "soon" | "waiting" | "appeal" | "renewal" | "active";

const FLAG_LABEL: Record<Exclude<Highlight, "none">, string> = {
  overdue: "Overdue",
  soon: "Due soon",
  renewal: "Renewal",
  waiting: "Waiting",
};

function matchesFlag(item: DecoratedRequest, flag: Flag): boolean {
  if (flag === "all") return true;
  if (flag === "overdue") return isOverdue(item);
  if (flag === "soon") return isDueSoon(item);
  if (flag === "waiting") return isWaiting(item);
  if (flag === "appeal") return isAppealOpen(item);
  if (flag === "renewal") return isRenewalAlert(item);
  return isActive(item);
}

export function Dashboard() {
  useTitle("Dashboard");
  const { requests, settings } = useStore();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [flag, setFlag] = useState<Flag>("all");
  const [status, setStatus] = useState<Status | "all">("all");
  const [plan, setPlan] = useState<PlanType | "all">("all");
  const [type, setType] = useState<RequestType | "all">("all");
  const [urgency, setUrgency] = useState<Urgency | "all">("all");

  const view = useMemo(() => decorateAll(requests, settings, now), [requests, settings, now]);
  const filtered = view.filter((item) => {
    if (!matchesFlag(item, flag)) return false;
    if (status !== "all" && item.request.status !== status) return false;
    if (plan !== "all" && item.request.planType !== plan) return false;
    if (type !== "all" && item.request.requestType !== type) return false;
    if (urgency !== "all" && item.request.urgency !== urgency) return false;
    const q = query.trim().toLowerCase();
    if (q && !searchText(item.request).includes(q)) return false;
    return true;
  });

  const reminders = view.flatMap((item) => item.remindersDue.map((reminder) => ({ reminder, item })));
  const filtersOn = flag !== "all" || status !== "all" || plan !== "all" || type !== "all" || urgency !== "all" || query.trim() !== "";

  const stats: { id: Flag; label: string; count: number; hint: string }[] = [
    { id: "overdue", label: "Overdue", count: view.filter(isOverdue).length, hint: "Decision or filing window" },
    { id: "soon", label: "Due soon", count: view.filter(isDueSoon).length, hint: `Within ${settings.timeframes.dueSoonHours} hours` },
    { id: "waiting", label: "Waiting", count: view.filter(isWaiting).length, hint: "Statement or a missing date" },
    { id: "appeal", label: "Appeal window", count: view.filter(isAppealOpen).length, hint: "Denial still inside the window" },
    { id: "renewal", label: "Renewals", count: view.filter(isRenewalAlert).length, hint: `Due or expired · ${settings.timeframes.renewalAlertDays}d alert` },
    { id: "active", label: "Active", count: view.filter(isActive).length, hint: "Submitted, pending, or on appeal" },
  ];

  const dateLine = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(now);

  function toggle(next: Flag) {
    setFlag((current) => (current === next ? "all" : next));
  }

  return (
    <div className="page">
      <header className="page-head">
        <p className="kicker">{dateLine}</p>
        <div className="page-head-row">
          <div>
            <h1>Dashboard</h1>
            <p className="lede">Prescription prior authorizations, exceptions, and renewals. {requests.length} in this browser.</p>
          </div>
          <Link to="/requests/new" className="btn btn-primary">
            New request
          </Link>
        </div>
      </header>

      <div className="stats" data-testid="stats">
        {stats.map((stat) => (
          <button
            key={stat.id}
            type="button"
            className={`stat stat-${stat.id}`}
            aria-pressed={flag === stat.id}
            data-testid={`stat-${stat.id}`}
            onClick={() => toggle(stat.id)}
          >
            <span className="stat-value">{stat.count}</span>
            <span className="stat-label">{stat.label}</span>
            <span className="stat-hint">{stat.hint}</span>
          </button>
        ))}
      </div>

      {reminders.length > 0 ? (
        <section className="section-card reminders" data-testid="reminders">
          <h2>Follow-ups due</h2>
          <ul className="plain-list">
            {reminders.map(({ reminder, item }) => (
              <li key={reminder.id}>
                <Link to={`/requests/${item.request.id}`}>
                  <strong>{reminder.note}</strong>
                  <span className="meta">
                    {item.request.patientRef} · {item.request.drugName} · {formatDateOnly(reminder.due)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="filters">
        <label className="field grow">
          <span className="visually-hidden">Search</span>
          <input
            type="search"
            data-testid="search"
            placeholder="Search drug, ref, prescriber, plan, NDC"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <Select label="Status" value={status} onChange={(value) => setStatus(value as Status | "all")}>
          <option value="all">All statuses</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>
              {STATUS_LABEL[item]}
            </option>
          ))}
        </Select>
        <Select label="Plan" value={plan} onChange={(value) => setPlan(value as PlanType | "all")}>
          <option value="all">All plans</option>
          {PLAN_TYPES.map((item) => (
            <option key={item} value={item}>
              {PLAN_LABEL[item]}
            </option>
          ))}
        </Select>
        <Select label="Type" value={type} onChange={(value) => setType(value as RequestType | "all")}>
          <option value="all">All request types</option>
          {REQUEST_TYPES.map((item) => (
            <option key={item} value={item}>
              {REQUEST_LABEL[item]}
            </option>
          ))}
        </Select>
        <Select label="Urgency" value={urgency} onChange={(value) => setUrgency(value as Urgency | "all")}>
          <option value="all">Standard and expedited</option>
          {URGENCIES.map((item) => (
            <option key={item} value={item}>
              {urgencyLabel(item)}
            </option>
          ))}
        </Select>
        {filtersOn ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setFlag("all");
              setStatus("all");
              setPlan("all");
              setType("all");
              setUrgency("all");
              setQuery("");
            }}
          >
            Clear filters
          </button>
        ) : null}
      </div>

      <p className="result-count">
        {filtered.length} of {requests.length} shown
      </p>

      {requests.length === 0 ? (
        <div className="empty">
          <h2>No requests in this browser</h2>
          <p>Start a request, or load the fictional sample cases to see how the queue, clocks, and letters work.</p>
          <div className="inline-actions">
            <Link to="/requests/new" className="btn btn-primary">
              New request
            </Link>
            <Link to="/settings" className="btn">
              Load sample data
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <h2>Nothing matches</h2>
          <p>Clear a filter or search for a drug, initials, or case number.</p>
        </div>
      ) : (
        <div className="request-list" data-testid="request-list">
          {filtered.map((item) => {
            const request = item.request;
            return (
              <Link
                key={request.id}
                to={`/requests/${request.id}`}
                className={`request highlight-${item.highlight}`}
                data-testid={`request-${request.id}`}
              >
                <div className="row-title">
                  <h2>
                    {request.drugName} {request.strength}
                  </h2>
                  <div className="pills">
                    {request.urgency === "expedited" ? <span className="pill pill-expedited">Expedited</span> : null}
                    <span className={`pill pill-status st-${request.status}`}>{STATUS_LABEL[request.status]}</span>
                    {item.highlight !== "none" ? <span className={`pill pill-flag flag-${item.highlight}`}>{FLAG_LABEL[item.highlight]}</span> : null}
                  </div>
                </div>
                <p className="row-sub">
                  <span className="mono">{request.patientRef}</span>
                  {" · "}
                  {REQUEST_LABEL[request.requestType]}
                  {" · "}
                  {PLAN_LABEL[request.planType]}
                  {request.prescriber ? ` · ${request.prescriber}` : ""}
                </p>
                <p className={`row-dead tone-${item.highlight}`}>{queueLine(item)}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="field filter-field">
      <span className="visually-hidden">{label}</span>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  );
}
