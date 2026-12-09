import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { apiUrl } from "../api";

type AuditEvent = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata_json: Record<string, string | number | boolean | string[]> | null;
  created_at: string;
  actor_email: string | null;
  actor_display_name: string | null;
};

const AUDIT_ACTION_LABELS: Record<string, { label: string; group: string }> = {
  "department.candidate_created": { label: "Department candidate created", group: "Department registry" },
  "department.verified": { label: "Department verified", group: "Department registry" },
  "source.candidate_created": { label: "Source candidate created", group: "Source registry" },
  "source.policy_reviewed": { label: "Source policy reviewed", group: "Source registry" },
  "content.draft_created": { label: "Content draft created", group: "Editorial" },
  "content.draft_edited": { label: "Content draft edited", group: "Editorial" },
  "content.review_approved": { label: "Content review approved", group: "Editorial" },
  "content.review_rejected": { label: "Content review rejected", group: "Editorial" },
  "content.published": { label: "Content published", group: "Editorial" },
  "ai.assist_requested": { label: "AI research assistance requested", group: "AI assistance" }
};

function auditActionLabel(action: string) {
  return AUDIT_ACTION_LABELS[action] ?? { label: action.replaceAll(".", " ").replaceAll("_", " "), group: "Other activity" };
}

function formatAuditTimestamp(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

export default function AuditPanel() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [appliedAction, setAppliedAction] = useState("");
  const [appliedEntity, setAppliedEntity] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    const params = new URLSearchParams({ limit: "50", offset: String(offset) });
    if (appliedAction) params.set("action", appliedAction);
    if (appliedEntity) params.set("entity_type", appliedEntity);
    fetch(apiUrl("/api/admin/audit?" + params.toString()), {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    }).then(async response => {
      if (!response.ok) throw new Error(response.status === 403
        ? "Audit trail is restricted to administrators with audit:read permission."
        : "Audit trail is unavailable. Confirm the D1 migration and administrator access.");
      return response.json() as Promise<{ events?: AuditEvent[]; pagination?: { has_more?: boolean } }>;
    }).then(data => {
      setEvents(Array.isArray(data.events) ? data.events : []);
      setHasMore(data.pagination?.has_more === true);
      setMessage("");
      setState("ready");
    }).catch(error => {
      if (!controller.signal.aborted) {
        setMessage(error instanceof Error ? error.message : "Audit trail could not be loaded.");
        setState("error");
      }
    });
    return () => controller.abort();
  }, [appliedAction, appliedEntity, offset, refresh]);

  return <section className="cc-audit">
    <div className="cc-audit-head">
      <div><span>PRIVILEGED SECURITY RECORDS</span><h2>Audit trail</h2><p>Read-only administrative activity history. IP hashes and authentication tokens are never displayed.</p></div>
      <span className="cc-audit-lock"><ShieldCheck size={15}/> audit:read</span>
    </div>
    <form className="cc-audit-filters" onSubmit={event => { event.preventDefault(); setAppliedAction(action.trim()); setAppliedEntity(entityType.trim()); setOffset(0); }}>
      <label><span>Exact action</span><input value={action} maxLength={80} onChange={event => setAction(event.target.value)} placeholder="e.g. content.approved"/></label>
      <label><span>Entity type</span><input value={entityType} maxLength={60} onChange={event => setEntityType(event.target.value)} placeholder="e.g. content"/></label>
      <button type="submit">Apply filters</button>
      <button type="button" className="secondary" onClick={() => { setAction(""); setEntityType(""); setAppliedAction(""); setAppliedEntity(""); setOffset(0); setRefresh(value => value + 1); }}>Clear</button>
    </form>
    <div className="cc-audit-count">{state === "ready" ? events.length + " audit events returned (maximum 50)" : "Protected audit events"}</div>
    {state === "loading" ? <div className="cc-audit-empty">Loading audit records…</div>
      : state === "error" ? <div className="cc-audit-empty error">{message}</div>
      : events.length === 0 ? <div className="cc-audit-empty"><ShieldCheck size={22}/><b>No audit events recorded</b><span>No recorded events match the current filters. Clear the filters or refresh to check the full retained audit history. Events appear only after real administrative actions; sample activity is never inserted.</span></div>
      : <div className="cc-audit-list">{events.map(event => <article key={event.id}>
        <div className="cc-audit-event-top"><div><b>{auditActionLabel(event.action).label}</b><small>{event.action} · {auditActionLabel(event.action).group}</small></div><time dateTime={event.created_at} title={event.created_at}>{formatAuditTimestamp(event.created_at)}</time></div>
        <div className="cc-audit-event-meta"><span>{event.actor_display_name || event.actor_email || "System / unknown actor"}</span><span>{event.entity_type}{event.entity_id ? " · " + event.entity_id : ""}</span></div>
        {event.metadata_json && <details><summary>Safe event metadata</summary><pre>{JSON.stringify(event.metadata_json, null, 2)}</pre></details>}
      </article>)}</div>}
    <div className="cc-audit-pagination"><button type="button" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - 50))}><ChevronLeft size={14}/> Previous</button><span>Offset {offset}</span><button type="button" disabled={!hasMore} onClick={() => setOffset(value => value + 50)}>Next <ChevronRight size={14}/></button><button type="button" className="refresh" disabled={state === "loading"} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={13}/> Refresh</button></div>
  </section>;
}
