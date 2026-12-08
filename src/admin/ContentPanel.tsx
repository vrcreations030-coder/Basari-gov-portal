import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ExternalLink, FileText, History, Plus, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { apiUrl, safeExternalUrl } from "../api";

type RevisionRecord = { id: string; revision_number: number; change_summary: string | null; created_at: string };
type RevisionPanelState = { open: boolean; status: "loading" | "ready" | "error"; revisions: RevisionRecord[]; message: string };
type DraftSource = { id: string; source_name: string; source_url: string; enabled: number; terms_reviewed_at: string | null; robots_reviewed_at: string | null; policy_access_allowed: number | null; department_active: number; department_verification_status: string; department_name: string };

type EditorialItem = {
  id: string;
  content_type: string;
  title: string;
  title_hi: string | null;
  slug: string;
  summary: string | null;
  summary_hi: string | null;
  article_body: string | null;
  details_json: string | null;
  official_source_url: string;
  announcement_date: string | null;
  first_published_at: string | null;
  last_updated_at: string | null;
  next_review_at: string | null;
  status: string;
  risk_level: string;
  created_at: string;
  updated_at: string;
  department_name_en: string | null;
  department_name_hi: string | null;
  level: string;
  state_code: string | null;
  revision_count: number;
};

const statuses = ["detected", "extracted", "analyzed", "drafted", "verification", "approved", "published", "rejected", "archived"];
const types = ["scheme", "recruitment", "result", "notice", "news", "service_update", "other"];

export default function ContentPanel() {
  const [items, setItems] = useState<EditorialItem[]>([]);
  const [status, setStatus] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [revisionPanels, setRevisionPanels] = useState<Record<string, RevisionPanelState>>({});
  const [sources, setSources] = useState<DraftSource[]>([]);
  const [draftOpen, setDraftOpen] = useState(false);
  const [editing, setEditing] = useState<EditorialItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editMessage, setEditMessage] = useState("");
  const [editForm, setEditForm] = useState({ title: "", title_hi: "", slug: "", summary: "", summary_hi: "", article_body: "", details_json: "", official_source_url: "", announcement_date: "" });
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftMessage, setDraftMessage] = useState("");
  const [adminRole, setAdminRole] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [nextReviewDates, setNextReviewDates] = useState<Record<string, string>>({});
  const [workflowBusy, setWorkflowBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState({ source_id: "", content_type: "scheme", title: "", title_hi: "", slug: "", summary: "", article_body: "", details_json: "", official_source_url: "", announcement_date: "" });
  const eligibleSources = sources.filter(source => source.terms_reviewed_at && source.robots_reviewed_at && source.policy_access_allowed === 1 && source.department_active === 1 && source.department_verification_status === "verified");

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl("/api/admin/me"), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async response => {
        if (!response.ok) throw new Error("Admin role unavailable");
        return response.json() as Promise<{ admin?: { role?: string } }>;
      })
      .then(data => setAdminRole(data.admin?.role || ""))
      .catch(() => { if (!controller.signal.aborted) setAdminRole(""); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl("/api/admin/sources"), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async response => {
        if (!response.ok) throw new Error("Reviewed source registry is unavailable.");
        return response.json() as Promise<{ sources?: DraftSource[] }>;
      })
      .then(data => setSources(Array.isArray(data.sources) ? data.sources : []))
      .catch(() => { if (!controller.signal.aborted) setSources([]); });
    return () => controller.abort();
  }, [refresh]);

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draftSaving) return;
    setDraftSaving(true);
    setDraftMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/content"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ...draft,
          title_hi: draft.title_hi || null,
          summary: draft.summary || null,
          announcement_date: draft.announcement_date || null
        })
      });
      const data = await response.json() as { item?: { slug: string }; error?: string };
      if (!response.ok) throw new Error(data.error || "Draft could not be created.");
      setDraftMessage("Draft created. It is not published and requires review.");
      setDraftOpen(false);
      setDraft({ source_id: "", content_type: "scheme", title: "", title_hi: "", slug: "", summary: "", article_body: "", details_json: "", official_source_url: "", announcement_date: "" });
      setStatus("drafted");
      setOffset(0);
      setRefresh(value => value + 1);
    } catch (error) {
      setDraftMessage(error instanceof Error ? error.message : "Draft could not be created.");
    } finally {
      setDraftSaving(false);
    }
  }

  async function saveDraftEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || editSaving) return;
    setEditSaving(true);
    setEditMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/content/" + encodeURIComponent(editing.id)), {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...editForm, expected_revision: editing.revision_count,
          title_hi: editForm.title_hi || null, summary: editForm.summary || null,
          summary_hi: editForm.summary_hi || null, announcement_date: editForm.announcement_date || null })
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Draft update failed.");
      setEditMessage("Draft updated. A new revision and audit event were recorded; it remains unpublished.");
      setEditing(null);
      setRefresh(value => value + 1);
    } catch (error) {
      setEditMessage(error instanceof Error ? error.message : "Draft update failed.");
    } finally { setEditSaving(false); }
  }

  async function reviewDraft(item: EditorialItem, decision: "approve" | "reject") {
    const notes = (reviewNotes[item.id] || "").trim();
    if (decision === "reject" && !notes) {
      setMessage("Add a clear reason before rejecting this draft.");
      return;
    }
    setWorkflowBusy(item.id);
    setMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/content/" + encodeURIComponent(item.id) + "/review"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ decision, notes: notes || null })
      });
      const data = await response.json() as { error?: string; status?: string };
      if (!response.ok) throw new Error(data.error || "Review could not be recorded.");
      setMessage(decision === "approve" ? "Independent review approved. A different authorized administrator must publish it." : "Draft rejected. The review reason has been recorded.");
      setReviewNotes(value => ({ ...value, [item.id]: "" }));
      setRefresh(value => value + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Review could not be recorded.");
    } finally { setWorkflowBusy(null); }
  }

  async function publishApproved(item: EditorialItem) {
    const nextReview = nextReviewDates[item.id] || "";
    if (!nextReview) {
      setMessage("Choose a future next-review date before publishing.");
      return;
    }
    setWorkflowBusy(item.id);
    setMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/content/" + encodeURIComponent(item.id) + "/publish"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ next_review_at: nextReview })
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Publication was blocked.");
      setMessage("Article published. Its next review date is recorded.");
      setRefresh(value => value + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Publication was blocked.");
    } finally { setWorkflowBusy(null); }
  }

  async function toggleRevisionHistory(contentId: string) {
    const current = revisionPanels[contentId];
    if (current?.status === "loading") return;
    if (current?.status === "ready") {
      setRevisionPanels(value => ({ ...value, [contentId]: { ...current, open: !current.open } }));
      return;
    }
    setRevisionPanels(value => ({ ...value, [contentId]: { open: true, status: "loading", revisions: [], message: "" } }));
    try {
      const response = await fetch(apiUrl("/api/admin/content/" + encodeURIComponent(contentId) + "/revisions?limit=20"), {
        headers: { Accept: "application/json" }
      });
      if (!response.ok) throw new Error(response.status === 403
        ? "Your role cannot read revision history."
        : "Revision history is unavailable.");
      const data = await response.json() as { revisions?: RevisionRecord[] };
      setRevisionPanels(value => ({
        ...value,
        [contentId]: { open: true, status: "ready", revisions: Array.isArray(data.revisions) ? data.revisions : [], message: "" }
      }));
    } catch (error) {
      setRevisionPanels(value => ({
        ...value,
        [contentId]: { open: true, status: "error", revisions: [], message: error instanceof Error ? error.message : "Revision history could not be loaded." }
      }));
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    const params = new URLSearchParams({ limit: "50", offset: String(offset) });
    if (status !== "ALL") params.set("status", status);
    if (type !== "ALL") params.set("type", type);
    if (appliedQuery) params.set("q", appliedQuery);
    fetch(apiUrl("/api/admin/content?" + params.toString()), {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    }).then(async response => {
      if (!response.ok) throw new Error(response.status === 403
        ? "Your administrator role does not have permission to read editorial records."
        : "Editorial records are unavailable. Check D1 and your administrator access.");
      return response.json() as Promise<{ items?: EditorialItem[]; pagination?: { returned?: number; has_more?: boolean } }>;
    }).then(data => {
      setItems(Array.isArray(data.items) ? data.items : []);
      setHasMore(data.pagination?.has_more === true);
      setMessage("");
      setState("ready");
    }).catch(error => {
      if (!controller.signal.aborted) {
        setMessage(error instanceof Error ? error.message : "Editorial records could not be loaded.");
        setState("error");
      }
    });
    return () => controller.abort();
  }, [status, type, appliedQuery, refresh, offset]);

  return <section className="cc-editorial">
    <div className="cc-editorial-head">
      <div><span>PROTECTED EDITORIAL REGISTER</span><h2>Content command</h2><p>Drafts require independent review; publication is restricted to a different authorized administrator and a future review date.</p></div>
      <div className="cc-editorial-head-actions"><button type="button" onClick={() => setDraftOpen(value => !value)} disabled={eligibleSources.length === 0}><Plus size={14}/> Create draft</button><button type="button" onClick={() => setRefresh(value => value + 1)} disabled={state === "loading"}><RefreshCw size={14}/> Refresh</button></div>
    </div>
    {draftMessage && <p className="cc-draft-message" role="status">{draftMessage}</p>}
    {editMessage && <p className="cc-draft-message" role="status">{editMessage}</p>}\n    {eligibleSources.length === 0 && <p className="cc-draft-hint">No source has an allowed terms/access decision, recorded policy review and verified active department. Review the source policy and department evidence before drafting; automated scanning remains disabled.</p>}
    {draftOpen && <form className="cc-draft-form" onSubmit={createDraft}>
      <div className="cc-draft-form-head"><strong>New unpublished draft</strong><span>All drafts start as high-risk and require independent review.</span></div>
      <label>Policy-reviewed official source (scanner disabled)<select required value={draft.source_id} onChange={event => {
        const selected = eligibleSources.find(source => source.id === event.target.value);
        setDraft(value => ({ ...value, source_id: event.target.value, official_source_url: selected?.source_url ?? "" }));
      }}><option value="">Choose a reviewed source</option>{eligibleSources.map(source => <option key={source.id} value={source.id}>{source.source_name} · {source.department_name}</option>)}</select></label>
      <div className="cc-draft-grid">
        <label>Content type<select value={draft.content_type} onChange={event => setDraft(value => ({ ...value, content_type: event.target.value }))}>{types.map(value => <option key={value} value={value}>{value.replace("_", " ")}</option>)}</select></label>
        <label>Announcement date<input type="date" value={draft.announcement_date} onChange={event => setDraft(value => ({ ...value, announcement_date: event.target.value }))}/></label>
        <label>English title<input required maxLength={240} value={draft.title} onChange={event => setDraft(value => ({ ...value, title: event.target.value }))}/></label>
        <label>Hindi title<input maxLength={240} value={draft.title_hi} onChange={event => setDraft(value => ({ ...value, title_hi: event.target.value }))}/></label>
        <label>URL slug<input required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={event => setDraft(value => ({ ...value, slug: event.target.value }))}/></label>
        <label>Official source URL<input required type="url" value={draft.official_source_url} onChange={event => setDraft(value => ({ ...value, official_source_url: event.target.value }))}/></label>
      </div>
      <label>Summary<textarea maxLength={1500} rows={3} value={draft.summary} onChange={event => setDraft(value => ({ ...value, summary: event.target.value }))}/></label>
      <label>Article body (plain text; no HTML)<textarea maxLength={20000} rows={6} value={draft.article_body} onChange={event => setDraft(value => ({ ...value, article_body: event.target.value }))}/></label>
      <label>Structured details JSON (optional)<textarea maxLength={12000} rows={5} placeholder='{"eligibility":["..."],"benefits":["..."],"documents":["..."]}' value={draft.details_json} onChange={event => setDraft(value => ({ ...value, details_json: event.target.value }))}/></label>
      <div className="cc-draft-form-actions"><button type="button" onClick={() => setDraftOpen(false)} disabled={draftSaving}>Cancel</button><button type="submit" disabled={draftSaving || eligibleSources.length === 0}>{draftSaving ? "Saving…" : "Save unpublished draft"}</button></div>
    </form>}
    <form className="cc-editorial-filters" onSubmit={event => { event.preventDefault(); setAppliedQuery(query.trim()); setOffset(0); }}>
      <label><span>Status</span><select value={status} onChange={event => { setStatus(event.target.value); setOffset(0); }}><option value="ALL">All statuses</option>{statuses.map(value => <option key={value} value={value}>{value.replace("_", " ")}</option>)}</select></label>
      <label><span>Content type</span><select value={type} onChange={event => { setType(event.target.value); setOffset(0); }}><option value="ALL">All types</option>{types.map(value => <option key={value} value={value}>{value.replace("_", " ")}</option>)}</select></label>
      <label className="cc-editorial-search"><span>Search title / summary</span><div><Search size={15}/><input value={query} maxLength={120} onChange={event => setQuery(event.target.value)} placeholder="Hindi or English keywords"/></div></label>
      <button type="submit">Apply filters</button>
    </form>
    <div className="cc-editorial-summary"><span><FileText size={15}/> {state === "ready" ? items.length + " records returned (maximum 50)" : "Editorial records"}</span><span><ShieldCheck size={15}/> Server-side role permission required</span></div>
    {state === "loading" ? <div className="cc-editorial-empty">Loading protected editorial records…</div>
      : state === "error" ? <div className="cc-editorial-empty error">{message}</div>
      : items.length === 0 ? <div className="cc-editorial-empty">No editorial records match these filters. The database may not contain imported records yet.</div>
      : <><div className="cc-editorial-list">{items.map(item => <article key={item.id}>
        <div className="cc-editorial-row-head"><span className="cc-editorial-type">{item.content_type.replace("_", " ")}</span><span className={"cc-editorial-status status-" + item.status}>{item.status}</span><span className={"cc-editorial-risk risk-" + item.risk_level}>{item.risk_level} risk</span></div>
        <h3>{item.title}</h3>{item.title_hi && item.title_hi !== item.title && <h4>{item.title_hi}</h4>}
        {(item.summary || item.summary_hi) && <p>{item.summary_hi || item.summary}</p>}
        <div className="cc-editorial-meta"><span>{item.department_name_en || item.department_name_hi || "Department not recorded"}</span><span>Updated: {item.updated_at}</span><span>Revisions: {item.revision_count}</span></div>
        <button type="button" className="cc-editorial-history-toggle" onClick={() => void toggleRevisionHistory(item.id)} disabled={revisionPanels[item.id]?.status === "loading"}>
          <History size={13}/> {revisionPanels[item.id]?.status === "loading" ? "Loading history…" : "Revision history"} <span>({item.revision_count})</span> <ChevronDown size={13}/>
        </button>
        {revisionPanels[item.id]?.open && <div className="cc-editorial-history">
          {revisionPanels[item.id].status === "loading" ? <span>Loading revision records…</span>
            : revisionPanels[item.id].status === "error" ? <span className="error">{revisionPanels[item.id].message}</span>
            : revisionPanels[item.id].revisions.length === 0 ? <span>No revision records have been recorded yet.</span>
            : revisionPanels[item.id].revisions.map(revision => <div key={revision.id}><b>Revision {revision.revision_number}</b><span>{revision.change_summary || "No change summary recorded"}</span><time>{revision.created_at}</time></div>)}
        </div>}
        {editing?.id === item.id && <form className="cc-draft-form" onSubmit={saveDraftEdit}>
          <div className="cc-draft-form-head"><strong>Edit unpublished draft</strong><span>Revision {editing.revision_count}; edits are blocked if another administrator changes this draft first</span></div>
          <div className="cc-draft-grid">
            <label>English title<input required maxLength={240} value={editForm.title} onChange={event => setEditForm(value => ({ ...value, title: event.target.value }))}/></label>
            <label>Hindi title<input maxLength={240} value={editForm.title_hi} onChange={event => setEditForm(value => ({ ...value, title_hi: event.target.value }))}/></label>
            <label>URL slug<input required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={editForm.slug} onChange={event => setEditForm(value => ({ ...value, slug: event.target.value }))}/></label>
            <label>Announcement date<input type="date" value={editForm.announcement_date} onChange={event => setEditForm(value => ({ ...value, announcement_date: event.target.value }))}/></label>
            <label>Official source URL<input required type="url" value={editForm.official_source_url} onChange={event => setEditForm(value => ({ ...value, official_source_url: event.target.value }))}/></label>
          </div>
          <label>English summary<textarea rows={3} maxLength={1500} value={editForm.summary} onChange={event => setEditForm(value => ({ ...value, summary: event.target.value }))}/></label>
          <label>Hindi summary<textarea rows={3} maxLength={1500} value={editForm.summary_hi} onChange={event => setEditForm(value => ({ ...value, summary_hi: event.target.value }))}/></label>
          <label>Article body (plain text; no HTML)<textarea rows={6} maxLength={20000} value={editForm.article_body} onChange={event => setEditForm(value => ({ ...value, article_body: event.target.value }))}/></label>
          <label>Structured details JSON<textarea rows={5} maxLength={12000} value={editForm.details_json} onChange={event => setEditForm(value => ({ ...value, details_json: event.target.value }))}/></label>
          <div className="cc-draft-form-actions"><button type="button" disabled={editSaving} onClick={() => setEditing(null)}>Cancel</button><button type="submit" disabled={editSaving}>{editSaving ? "Saving…" : "Save new revision"}</button></div>
        </form>}
        <div className="cc-editorial-actions">{item.status === "drafted" && <button type="button" onClick={() => {
          setEditing(item); setEditMessage("");
          setEditForm({ title: item.title, title_hi: item.title_hi || "", slug: item.slug, summary: item.summary || "", summary_hi: item.summary_hi || "", article_body: item.article_body || "", details_json: item.details_json || "", official_source_url: item.official_source_url, announcement_date: item.announcement_date || "" });
        }}>Edit draft</button>}{item.status === "drafted" && ["super_admin", "editor", "reviewer"].includes(adminRole) && <div className="cc-review-actions"><label>Reviewer note (required for rejection)<textarea rows={2} maxLength={500} value={reviewNotes[item.id] || ""} onChange={event => setReviewNotes(value => ({ ...value, [item.id]: event.target.value }))}/></label><div><button type="button" disabled={workflowBusy === item.id} onClick={() => void reviewDraft(item, "approve")}>{workflowBusy === item.id ? "Saving…" : "Approve independently"}</button><button type="button" disabled={workflowBusy === item.id} onClick={() => void reviewDraft(item, "reject")}>Reject with reason</button></div></div>}{item.status === "approved" && ["super_admin", "editor"].includes(adminRole) && <div className="cc-review-actions"><label>Next review date<input type="date" min={new Date().toISOString().slice(0, 10)} value={nextReviewDates[item.id] || ""} onChange={event => setNextReviewDates(value => ({ ...value, [item.id]: event.target.value }))}/></label><button type="button" disabled={workflowBusy === item.id} onClick={() => void publishApproved(item)}>{workflowBusy === item.id ? "Publishing…" : "Publish approved article"}</button></div>}{item.status === "published" && <a href={item.content_type === "scheme" ? "/yojana/" + item.slug + "/" : "/news/" + item.slug + "/"} target="_blank" rel="noopener noreferrer">Open public article <ExternalLink size={12}/></a>}{safeExternalUrl(item.official_source_url) && <a href={safeExternalUrl(item.official_source_url)!} target="_blank" rel="noopener noreferrer">Official source <ExternalLink size={12}/></a>}</div>
      </article>)}</div><div className="cc-editorial-pagination"><button type="button" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - 50))}>Previous</button><span>Records {offset + (items.length ? 1 : 0)}–{offset + items.length}</span><button type="button" disabled={!hasMore} onClick={() => setOffset(value => value + 50)}>Next</button></div></>}
  </section>;
}
