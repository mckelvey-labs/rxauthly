import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { TemplateId } from "../types";
import { TEMPLATE_IDS } from "../types";
import { downloadBytes, safeFilePart } from "../lib/download";
import { fillTemplate, suggestedTemplate, TEMPLATE_META, templateOrDefault } from "../lib/letters";
import { useStore } from "../lib/store";
import { useNow, useTitle } from "../lib/useNow";

function isTemplateId(value: string | undefined): value is TemplateId {
  return Boolean(value && (TEMPLATE_IDS as readonly string[]).includes(value));
}

export function LetterPage() {
  const { id, templateId } = useParams();
  const now = useNow();
  const { requests, settings, flash } = useStore();
  const request = requests.find((item) => item.id === id);
  const active: TemplateId = isTemplateId(templateId) ? templateId : "supporting";
  const meta = TEMPLATE_META.find((item) => item.id === active) ?? TEMPLATE_META[0];
  const [copied, setCopied] = useState(false);
  useTitle(request ? meta.name : "Letter");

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

  const file = request;
  const text = fillTemplate(templateOrDefault(settings, active), file, now);
  const suggested = suggestedTemplate(file);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      flash("Copy was blocked by the browser. Select the letter and copy it manually.");
    }
  }

  async function downloadPdf() {
    const { letterPdfBytes } = await import("../lib/pdf");
    const bytes = letterPdfBytes(meta.name, text);
    downloadBytes(`rxauthly-${safeFilePart(file.patientRef)}-${active}.pdf`, bytes, "application/pdf");
  }

  return (
    <div className="letter-page">
      <div className="letter-toolbar no-print">
        <Link to={`/requests/${file.id}`} className="back-link">
          ← {file.drugName}
        </Link>
        <div className="template-switch" role="tablist" aria-label="Letter template">
          {TEMPLATE_META.map((item) => (
            <Link key={item.id} to={`/requests/${file.id}/letter/${item.id}`} className={item.id === active ? "on" : ""} role="tab" aria-selected={item.id === active}>
              {item.name}
              {item.id === suggested ? <span className="chip">Suggested</span> : null}
            </Link>
          ))}
        </div>
        <div className="letter-actions">
          <button type="button" className="btn" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void downloadPdf()}>
            Download PDF
          </button>
          <Link to={`/settings?template=${active}`} className="btn">
            Edit template
          </Link>
        </div>
      </div>
      <p className="draft-ribbon no-print">Draft for review. This letter has not been sent and is not a CMS form.</p>
      <article className="letter-sheet" data-testid="letter-body">
        {text}
      </article>
    </div>
  );
}
