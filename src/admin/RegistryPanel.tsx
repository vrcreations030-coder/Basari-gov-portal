import { useEffect, useState, type FormEvent } from "react";
import { Activity, Building2, ExternalLink, RefreshCw, Search, ShieldCheck } from "lucide-react";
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
  verification_evidence_url?: string | null; verification_notes?: string | null; verified_at?: string | null; verified_by_email?: string | null; verification_count?: number;
};
type Mode = "sources" | "departments";

export default function RegistryPanel({ initialMode = "departments" }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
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
  const [departmentCandidateOpen, setDepartmentCandidateOpen] = useState(false);
  const [departmentCandidateSaving, setDepartmentCandidateSaving] = useState(false);
  const [departmentCandidateMessage, setDepartmentCandidateMessage] = useState("");
  const [departmentCandidate, setDepartmentCandidate] = useState({ level: "central", state_code: "", unit_type: "department", name_en: "", name_hi: "", official_url: "" });
  const [verificationOpenId, setVerificationOpenId] = useState<string | null>(null);
  const [verificationSaving, setVerificationSaving] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [verificationForm, setVerificationForm] = useState({ evidence_url: "", notes: "", official_domain_confirmed: false });
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");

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

  async function createDepartmentCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (departmentCandidateSaving) return;
    setDepartmentCandidateSaving(true);
    setDepartmentCandidateMessage("");
    try {
      const payload = { ...departmentCandidate, state_code: departmentCandidate.level === "central" ? null : departmentCandidate.state_code };
      const response = await fetch(apiUrl("/api/admin/departments"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Department candidate could not be saved.");
      setDepartmentCandidateMessage("Department candidate saved as pending. It will not appear as verified until official directory evidence is reviewed.");
      setDepartmentCandidateOpen(false);
      setDepartmentCandidate({ level: "central", state_code: "", unit_type: "department", name_en: "", name_hi: "", official_url: "" });
      setRefresh(value => value + 1);
    } catch (error) {
      setDepartmentCandidateMessage(error instanceof Error ? error.message : "Department candidate could not be saved.");
    } finally { setDepartmentCandidateSaving(false); }
  }

  async function verifyDepartment(event: FormEvent<HTMLFormElement>, departmentId: string) {
    event.preventDefault();
    if (verificationSaving) return;
    setVerificationSaving(true);
    setVerificationMessage("");
    try {
      const response = await fetch(apiUrl("/api/admin/departments/" + encodeURIComponent(departmentId) + "/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(verificationForm)
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Department verification failed.");
      setVerificationMessage("Department verified with official directory evidence. Source onboarding is now available.");
      setVerificationOpenId(null);
      setVerificationForm({ evidence_url: "", notes: "", official_domain_confirmed: false });
      setRefresh(value => value + 1);
    } catch (error) {
      setVerificationMessage(error instanceof Error ? error.message : "Department verification failed.");
    } finally { setVerificationSaving(false); }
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
  const verifiedDepartments = departments.filter(department => department.is_active === 1 && department.verification_status === "verified").length;
  const rows = mode === "sources" ? sources : departments;
  const normalizedSearch = searchText.trim().toLocaleLowerCase();
  const filteredSources = sources.filter(source => {
    const matchesSearch = !normalizedSearch || [source.source_name, source.department_name, source.source_type, source.source_url, source.level, source.state_code].some(value => String(value ?? "").toLocaleLowerCase().includes(normalizedSearch));
    const matchesStatus = statusFilter === "all" || (statusFilter === "enabled" ? source.enabled === 1 : statusFilter === "disabled" ? source.enabled !== 1 : source.health_status === statusFilter);
    const matchesRegion = regionFilter === "all" || (regionFilter === "central" ? source.level === "central" : source.state_code === regionFilter);
    return matchesSearch && matchesStatus && matchesRegion;
  });
  const filteredDepartments = departments.filter(department => {
    const matchesSearch = !normalizedSearch || [department.name_en, department.name_hi, department.unit_type, department.official_url, department.level, department.state_code].some(value => String(value ?? "").toLocaleLowerCase().includes(normalizedSearch));
    const matchesStatus = statusFilter === "all" || (statusFilter === "verified" ? department.verification_status === "verified" : statusFilter === "pending" ? department.verification_status === "pending" : statusFilter === "inactive" ? department.is_active !== 1 || department.verification_status === "inactive" : department.verification_status === statusFilter);
    const matchesRegion = regionFilter === "all" || (regionFilter === "central" ? department.level === "central" : department.state_code === regionFilter);
    return matchesSearch && matchesStatus && matchesRegion;
  });
  const visibleRows = mode === "sources" ? filteredSources : filteredDepartments;
  return <section className="cc-registry">
    <div className="cc-registry-head">
      <div><span>PROTECTED DATABASE VIEW</span><h2>Official registry monitor</h2><p>Protected registry records. Super Admin can add candidates and record policy reviews; sources remain disabled.</p></div>
      <button onClick={() => setRefresh(value => value + 1)} disabled={state === "loading"}><RefreshCw size={14}/> Refresh</button>
    </div>
    {policyMessage && <p className="cc-draft-message" role="status">{policyMessage}</p>}
    {departmentCandidateMessage && <p className="cc-draft-message" role="status">{departmentCandidateMessage}</p>}
    {verificationMessage && <p className="cc-draft-message" role="status">{verificationMessage}</p>}
    {mode === "departments" && adminRole === "super_admin" && <div className="cc-draft-composer">
      <div className="cc-draft-composer-head"><div><strong>Department onboarding</strong><span>New entries start pending. Verification requires official government directory evidence.</span></div>
        <button type="button" onClick={() => setDepartmentCandidateOpen(value => !value)}>{departmentCandidateOpen ? "Close" : "Add department candidate"}</button></div>
      {departmentCandidateOpen && <form className="cc-draft-form" onSubmit={createDepartmentCandidate}>
        <div className="cc-draft-grid">
          <label>Government level<select value={departmentCandidate.level} onChange={event => setDepartmentCandidate(value => ({ ...value, level: event.target.value, state_code: event.target.value === "central" ? "" : value.state_code || "MP" }))}><option value="central">Central Government</option><option value="state">State Government</option></select></label>
          {departmentCandidate.level === "state" && <label>State<select value={departmentCandidate.state_code} onChange={event => setDepartmentCandidate(value => ({ ...value, state_code: event.target.value }))}><option value="MP">Madhya Pradesh</option><option value="UP">Uttar Pradesh</option></select></label>}
          <label>Organization type<select value={departmentCandidate.unit_type} onChange={event => setDepartmentCandidate(value => ({ ...value, unit_type: event.target.value }))}>{["ministry","department","independent_department","directorate","agency","attached_office","commission","statutory_body","autonomous_body","board","institution","psu","other"].map(type => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select></label>
          <label>English name<input required maxLength={180} value={departmentCandidate.name_en} onChange={event => setDepartmentCandidate(value => ({ ...value, name_en: event.target.value }))}/></label>
          <label>Hindi name<input maxLength={180} value={departmentCandidate.name_hi} onChange={event => setDepartmentCandidate(value => ({ ...value, name_hi: event.target.value }))}/></label>
          <label>Official HTTPS website<input required type="url" maxLength={2048} value={departmentCandidate.official_url} onChange={event => setDepartmentCandidate(value => ({ ...value, official_url: event.target.value }))}/></label>
        </div>
        <p>A public HTTPS website is required. Verification evidence must come from an official .gov.in / .nic.in directory or department page. This creates a pending record, not a verified department.</p>
        <div className="cc-draft-form-actions"><button type="button" disabled={departmentCandidateSaving} onClick={() => setDepartmentCandidateOpen(false)}>Cancel</button><button type="submit" disabled={departmentCandidateSaving}>{departmentCandidateSaving ? "Saving…" : "Save pending department"}</button></div>
      </form>}
    </div>}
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
    <div className="cc-registry-toolbar"><div><button type="button" className={mode === "sources" ? "active" : ""} aria-pressed={mode === "sources"} onClick={() => { setMode("sources"); setStatusFilter("all"); }}><Activity size={14}/> Sources</button><button type="button" className={mode === "departments" ? "active" : ""} aria-pressed={mode === "departments"} onClick={() => { setMode("departments"); setStatusFilter("all"); }}><Building2 size={14}/> Departments</button></div><small>MAX 200 SOURCES · 500 DEPARTMENTS</small></div>
    <div className="cc-registry-filterbar">
      <label className="cc-registry-search"><Search size={15}/><input type="search" value={searchText} onChange={event => setSearchText(event.target.value)} placeholder={mode === "sources" ? "Search source, department, URL…" : "Search department, Hindi name, website…"} aria-label="Search registry records"/></label>
      <label><span>Status</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>{mode === "sources" ? <><option value="all">All statuses</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option><option value="healthy">Healthy</option><option value="pending">Pending</option><option value="degraded">Degraded</option><option value="failed">Failed</option><option value="paused">Paused</option></> : <><option value="all">All statuses</option><option value="verified">Verified</option><option value="pending">Pending review</option><option value="inactive">Inactive</option><option value="needs_review">Needs review</option></>}</select></label>
      <label><span>Region</span><select value={regionFilter} onChange={event => setRegionFilter(event.target.value)}><option value="all">All regions</option><option value="central">Central</option><option value="MP">Madhya Pradesh</option><option value="UP">Uttar Pradesh</option></select></label>
      <small>{state === "ready" ? visibleRows.length + " of " + rows.length + " records" : "—"}</small>
    </div>
    {state === "loading" ? <div className="cc-registry-empty">Loading protected registry records…</div> : state === "error" ? <div className="cc-registry-empty error"><ShieldCheck size={18}/>{message}</div> : rows.length === 0 ? <div className="cc-registry-empty">No records are registered yet. Import individually verified official directory records after D1 setup.</div> : visibleRows.length === 0 ? <div className="cc-registry-empty">No records match these search and filter settings.</div> : <div className="cc-registry-list">
      {mode === "sources" ? filteredSources.map(source => <article key={source.id}>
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
      </article>) : filteredDepartments.map(department => <article key={department.id}>
        <div className="cc-registry-row-top"><b>{department.name_en}</b><span className={department.verification_status === "verified" ? "enabled" : "disabled"}>{department.verification_status.toUpperCase()}</span></div>
        <p>{department.name_hi ?? "Hindi name not recorded"} · {department.level.toUpperCase()}{department.state_code ? " / " + department.state_code : ""} · {department.unit_type.replaceAll("_", " ")}</p>
        <div className="cc-registry-meta"><span>{department.is_active === 1 ? "Active" : "Inactive"}</span><span>ID: {department.id}</span></div>
        {department.verified_at && <div className="cc-source-policy-evidence"><b>Verification record</b><span>{department.verified_by_email || "Verifier"} · {department.verified_at}</span><span>Evidence history: {department.verification_count ?? 1} recorded verification{department.verification_count === 1 ? "" : "s"}</span>{department.verification_evidence_url && <a href={safeExternalUrl(department.verification_evidence_url) || undefined} target="_blank" rel="noopener noreferrer">Latest official directory evidence <ExternalLink size={11}/></a>}<p>{department.verification_notes}</p></div>}
        {safeExternalUrl(department.official_url) && <a href={safeExternalUrl(department.official_url)!} target="_blank" rel="noopener noreferrer">Official website <ExternalLink size={12}/></a>}
        {adminRole === "super_admin" && department.is_active === 1 && ["pending", "needs_review"].includes(department.verification_status) && <div className="cc-source-policy">
          <button type="button" onClick={() => { setVerificationOpenId(verificationOpenId === department.id ? null : department.id); setVerificationMessage(""); }}>Verify from official directory</button>
          {verificationOpenId === department.id && <form className="cc-draft-form" onSubmit={event => void verifyDepartment(event, department.id)}>
            <strong>Official directory verification</strong>
            <label>Evidence page URL (HTTPS .gov.in / .nic.in)<input required type="url" maxLength={2048} value={verificationForm.evidence_url} onChange={event => setVerificationForm(value => ({ ...value, evidence_url: event.target.value }))}/></label>
            <label>Verification notes<textarea required minLength={20} maxLength={1000} rows={3} value={verificationForm.notes} onChange={event => setVerificationForm(value => ({ ...value, notes: event.target.value }))}/></label>
            <label className="cc-policy-check"><input type="checkbox" checked={verificationForm.official_domain_confirmed} onChange={event => setVerificationForm(value => ({ ...value, official_domain_confirmed: event.target.checked }))}/> I checked the official directory evidence and confirmed this organization and its website belong together</label>
            <div className="cc-draft-form-actions"><button type="button" disabled={verificationSaving} onClick={() => setVerificationOpenId(null)}>Cancel</button><button type="submit" disabled={verificationSaving}>{verificationSaving ? "Verifying…" : "Confirm department"}</button></div>
          </form>}
        </div>}
      </article>)}
    </div>}
  </section>;
}
