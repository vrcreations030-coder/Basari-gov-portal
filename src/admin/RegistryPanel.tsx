import { useEffect, useState, type FormEvent } from "react";
import { Activity, Building2, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { apiUrl, safeExternalUrl } from "../api";

type Source = {
  id: string; source_name: string; source_type: string; source_url: string;
  scan_interval_minutes: number; last_checked_at: string | null; next_check_at: string | null;
  last_success_at: string | null; last_http_status: number | null; health_status: string;
  enabled: number; terms_reviewed_at: string | null; robots_reviewed_at: string | null;
  reviewed_terms_url?: string | null; reviewed_robots_url?: string | null; policy_access_allowed?: number | null;
  policy_robots_allowed?: number | null; policy_review_notes?: string | null; policy_reviewed_at?: string | null; policy_reviewer_email?: string | null;
  department_name: string; level: string; state_code: string | null;
};
type Department = {
  id: string; level: string; state_code: string | null; unit_type: string;
  name_en: string; name_hi: string | null; official_url: string | null;
  verification_status: string; is_active: number;
};
type Mode = "sources" | "departments";

export default function RegistryPanel() {
  const [mode, setMode] = useState<Mode>("sources");
  const [sources, setSources] = useState<Source[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [adminRole, setAdminRole] = useState("");
  const [candidateOpen, setCandidateOpen] = useState(false);
  const [candidateSaving, setCandidateSaving] = useState(false);
  const [candidateMessage, setCandidateMessage] = useState("");
  const [candidate, setCandidate] = useState({ unit_id: "", source_name: "", source_type: "website", source_url: "", scan_interval_minutes: 360 });
  const [policyReviewingId, setPolicyReviewingId] = useState<string | null>(null);
  const [policySaving, setPolicySaving] = useState(false);
  const [policyMessage, setPolicyMessage] = useState("");
  const [policyForm, setPolicyForm] = useState({ terms_url: "", robots_url: "", access_allowed: false, robots_allows_automation: false, notes: "" });

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    Promise.all([
      fetch(apiUrl("/api/admin/sources"), { signal: controller.signal, headers: { Accept: "application/json" } }),
      fetch(apiUrl("/api/admin/departments"), { signal: controller.signal, headers: { Accept: "application/json" } }),
      fetch(apiUrl("/api/admin/me"), { signal: controller.signal, headers: { Accept: "application/json" } })
    ]).then(async ([sourceResponse, departmentResponse, adminResponse]) => {
      if (!sourceResponse.ok || !departmentResponse.ok || !adminResponse.ok) throw new Error("Protected registry data is unavailable. Check D1 and your administrator permissions.");
      const [sourceData, departmentData, adminData] = await Promise.all([
        sourceResponse.json() as Promise<{ sources?: Source[] }>,
        departmentResponse.json() as Promise<{ departments?: Department[] }>,
        adminResponse.json() as Promise<{ admin?: { role?: string } }>
      ]);
      setAdminRole(adminData.admin?.role || "");
      setSources(Array.isArray(sourceData.sources) ? sourceData.sources : []);
      setDepartments(Array.isArray(departmentData.departments) ? departmentData.departments : []);
      setMessage("");
      setState("ready");
    }).catch(error => {
      if (!controller.signal.aborted) {
        setMessage(error instanceof Error ? error.message : "Registry data could not be loaded.");
        setState("error");
      }
    });
    return () => controller.abort();
  }, [refresh]);

  async function addSourceCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (candidateSaving) return;
    setCandidateSaving(true);
    setCandidateMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/sources"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(candidate)
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Candidate could not be saved.");
      setCandidateMessage("Disabled source candidate saved. Terms and robots review are still pending; no scanning is enabled.");
      setCandidateOpen(false);
      setCandidate({ unit_id: "", source_name: "", source_type: "website", source_url: "", scan_interval_minutes: 360 });
      setRefresh(value => value + 1);
    } catch (error) {
      setCandidateMessage(error instanceof Error ? error.message : "Candidate could not be saved.");
    } finally { setCandidateSaving(false); }
  }

  function openPolicyReview(source: Source) {
    try {
      const origin = new URL(source.source_url).origin;
      setPolicyForm({ terms_url: source.source_url, robots_url: origin + "/robots.txt", access_allowed: false, robots_allows_automation: false, notes: "" });
      setPolicyReviewingId(source.id);
      setPolicyMessage("");
    } catch { setPolicyMessage("Source URL is invalid; policy review cannot start."); }
  }

  async function savePolicyReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!policyReviewingId || policySaving) return;
    setPolicySaving(true);
    setPolicyMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/sources/" + encodeURIComponent(policyReviewingId) + "/policy-review"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(policyForm)
      });
      const data = await response.json() as { error?: string; policy_reviewed?: boolean };
      if (!response.ok) throw new Error(data.error || "Policy review could not be saved.");
      setPolicyMessage(data.policy_reviewed
        ? "Policy review recorded. Source remains disabled; no automatic scanning is running."
        : "Policy restriction recorded. Source remains disabled and cannot be used for draft creation.");
      setPolicyReviewingId(null);
      setRefresh(value => value + 1);
    } catch (error) {
      setPolicyMessage(error instanceof Error ? error.message : "Policy review could not be saved.");
    } finally { setPolicySaving(false); }
  }

  const enabledSources = sources.filter(source => source.enabled === 1).length;
  const verifiedDepartments = departments.filter(department => department.verification_status === "verified").length;
  const rows = mode === "sources" ? sources : departments;
  return <section className="cc-registry">
    <div className="cc-registry-head">
      <div><span>PROTECTED DATABASE VIEW</span><h2>Official registry monitor</h2><p>Protected registry records. Super Admin can add candidates and record policy reviews; sources remain disabled.</p></div>
      <button onClick={() => setRefresh(value => value + 1)} disabled={state === "loading"}><RefreshCw size={14}/> Refresh</button>
    </div>
    {policyMessage && <p className="cc-draft-message" role="status">{policyMessage}</p>}
    {mode === "sources" && adminRole === "super_admin" && <div className="cc-draft-composer">
      <div className="cc-draft-composer-head"><div><strong>Source onboarding</strong><span>Add a candidate only. It remains disabled until terms and robots policies are separately reviewed.</span></div>
        <button type="button" onClick={() => setCandidateOpen(value => !value)}>{candidateOpen ? "Close" : "Add source candidate"}</button></div>
      {candidateMessage && <p className="cc-draft-message" role="status">{candidateMessage}</p>}
      {candidateOpen && <form className="cc-draft-form" onSubmit={addSourceCandidate}>
        <div className="cc-draft-grid">
          <label>Verified department<select required value={candidate.unit_id} onChange={event => setCandidate(value => ({ ...value, unit_id: event.target.value }))}><option value="">Choose department</option>{departments.filter(item => item.is_active === 1 && item.verification_status === "verified" && item.official_url).map(item => <option key={item.id} value={item.id}>{item.name_en} · {item.level}{item.state_code ? " / " + item.state_code : ""}</option>)}</select></label>
          <label>Source name<input required maxLength={180} value={candidate.source_name} onChange={event => setCandidate(value => ({ ...value, source_name: event.target.value }))}/></label>
          <label>Source type<select value={candidate.source_type} onChange={event => setCandidate(value => ({ ...value, source_type: event.target.value }))}>{["website", "rss", "api", "pdf_index", "press_release", "gazette"].map(type => <option key={type} value={type}>{type.replace("_", " ")}</option>)}</select></label>
          <label>Scan interval (minutes)<input type="number" min={30} max={10080} step={1} value={candidate.scan_interval_minutes} onChange={event => setCandidate(value => ({ ...value, scan_interval_minutes: Number(event.target.value) }))}/></label>
          <label>Official HTTPS source URL<input required type="url" maxLength={2048} value={candidate.source_url} onChange={event => setCandidate(value => ({ ...value, source_url: event.target.value }))}/></label>
        </div>
        <p>Security: URL hostname must exactly match the verified department website. New candidates are saved disabled with no terms/robots approval and cannot be scanned.</p>
        <div className="cc-draft-form-actions"><button type="button" disabled={candidateSaving} onClick={() => setCandidateOpen(false)}>Cancel</button><button type="submit" disabled={candidateSaving || departments.filter(item => item.is_active === 1 && item.verification_status === "verified" && item.official_url).length === 0}>{candidateSaving ? "Saving…" : "Save disabled candidate"}</button></div>
      </form>}
    </div>}
    <div className="cc-registry-stats">
      <article><small>REGISTERED SOURCES</small><b>{state === "ready" ? sources.length : "—"}</b></article>
      <article><small>ENABLED SOURCES</small><b>{state === "ready" ? enabledSources : "—"}</b></article>
      <article><small>DEPARTMENTS</small><b>{state === "ready" ? departments.length : "—"}</b></article>
      <article><small>VERIFIED DEPARTMENTS</small><b>{state === "ready" ? verifiedDepartments : "—"}</b></article>
    </div>
    <div className="cc-registry-toolbar"><div><button className={mode === "sources" ? "active" : ""} onClick={() => setMode("sources")}><Activity size={14}/> Sources</button><button className={mode === "departments" ? "active" : ""} onClick={() => setMode("departments")}><Building2 size={14}/> Departments</button></div><small>MAX 200 SOURCES · 500 DEPARTMENTS</small></div>
    {state === "loading" ? <div className="cc-registry-empty">Loading protected registry records…</div> : state === "error" ? <div className="cc-registry-empty error"><ShieldCheck size={18}/>{message}</div> : rows.length === 0 ? <div className="cc-registry-empty">No records are registered yet. Import individually verified official directory records after D1 setup.</div> : <div className="cc-registry-list">
      {mode === "sources" ? (rows as Source[]).map(source => <article key={source.id}>
        <div className="cc-registry-row-top"><b>{source.source_name}</b><span className={source.enabled === 1 ? "enabled" : "disabled"}>{source.enabled === 1 ? "ENABLED" : "DISABLED"}</span></div>
        <p>{source.department_name} · {source.level.toUpperCase()}{source.state_code ? " / " + source.state_code : ""} · {source.source_type}</p>
        <div className="cc-registry-meta"><span>Health: {source.health_status}</span><span>HTTP: {source.last_http_status ?? "—"}</span><span>Interval: {source.scan_interval_minutes} min</span></div>
        {safeExternalUrl(source.source_url) && <a href={safeExternalUrl(source.source_url)!} target="_blank" rel="noopener noreferrer">Open official source <ExternalLink size={12}/></a>}
        <small>Terms review: {source.terms_reviewed_at ? "recorded" : "pending"} · Robots review: {source.robots_reviewed_at ? "recorded" : "pending"} · Last checked: {source.last_checked_at ?? "Never"}</small>
        {source.policy_reviewed_at && <div className="cc-source-policy-evidence"><b>Latest policy decision</b><span>{source.policy_access_allowed === 1 ? "Terms allow access" : "Terms do not allow access"} · {source.policy_robots_allowed === 1 ? "robots permits automation" : "robots blocks automation"}</span><span>{source.policy_reviewer_email || "Reviewer"} · {source.policy_reviewed_at}</span>{source.reviewed_terms_url && <a href={safeExternalUrl(source.reviewed_terms_url) || undefined} target="_blank" rel="noopener noreferrer">Terms evidence <ExternalLink size={11}/></a>}{source.reviewed_robots_url && <a href={safeExternalUrl(source.reviewed_robots_url) || undefined} target="_blank" rel="noopener noreferrer">robots.txt <ExternalLink size={11}/></a>}<p>{source.policy_review_notes}</p></div>}
        {adminRole === "super_admin" && source.enabled === 0 && <div className="cc-source-policy">
          <button type="button" onClick={() => openPolicyReview(source)}>Record manual terms & robots review</button>
          {policyReviewingId === source.id && <form className="cc-draft-form" onSubmit={savePolicyReview}>
            <strong>Human policy attestation</strong>
            <label>Terms / acceptable-use page URL<input required type="url" maxLength={2048} value={policyForm.terms_url} onChange={event => setPolicyForm(value => ({ ...value, terms_url: event.target.value }))}/></label>
            <label>robots.txt URL<input required type="url" maxLength={2048} value={policyForm.robots_url} onChange={event => setPolicyForm(value => ({ ...value, robots_url: event.target.value }))}/></label>
            <label className="cc-policy-check"><input type="checkbox" checked={policyForm.access_allowed} onChange={event => setPolicyForm(value => ({ ...value, access_allowed: event.target.checked }))}/> I checked the terms and confirm they permit the intended automated access</label>
            <label className="cc-policy-check"><input type="checkbox" checked={policyForm.robots_allows_automation} onChange={event => setPolicyForm(value => ({ ...value, robots_allows_automation: event.target.checked }))}/> I checked robots.txt and confirm the intended paths are not disallowed</label>
            <label>Review evidence / notes<textarea required minLength={20} maxLength={1000} rows={3} value={policyForm.notes} onChange={event => setPolicyForm(value => ({ ...value, notes: event.target.value }))}/></label>
            <p>This records a human attestation only. The source stays disabled and this action does not fetch or scan the website.</p>
            <div className="cc-draft-form-actions"><button type="button" disabled={policySaving} onClick={() => setPolicyReviewingId(null)}>Cancel</button><button type="submit" disabled={policySaving}>{policySaving ? "Saving…" : "Record policy decision"}</button></div>
          </form>}
        </div>}
      </article>) : (rows as Department[]).map(department => <article key={department.id}>
        <div className="cc-registry-row-top"><b>{department.name_en}</b><span className={department.verification_status === "verified" ? "enabled" : "disabled"}>{department.verification_status.toUpperCase()}</span></div>
        <p>{department.name_hi ?? "Hindi name not recorded"} · {department.level.toUpperCase()}{department.state_code ? " / " + department.state_code : ""} · {department.unit_type.replaceAll("_", " ")}</p>
        <div className="cc-registry-meta"><span>{department.is_active === 1 ? "Active" : "Inactive"}</span><span>ID: {department.id}</span></div>
        {safeExternalUrl(department.official_url) && <a href={safeExternalUrl(department.official_url)!} target="_blank" rel="noopener noreferrer">Official website <ExternalLink size={12}/></a>}
      </article>)}
    </div>}
  </section>;
}
