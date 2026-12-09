import { readFile } from "node:fs/promises";

const [worker, authz, schema, adminAuth, aiAssist, sourcePlan, registryPanel] = await Promise.all([
  readFile(new URL("../src/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../src/authz.ts", import.meta.url), "utf8"),
  readFile(new URL("../schema.sql", import.meta.url), "utf8"),
  readFile(new URL("../src/admin-auth.ts", import.meta.url), "utf8"),
  readFile(new URL("../src/ai-assist.ts", import.meta.url), "utf8"),
  readFile(new URL("../../docs/source-registry-plan.md", import.meta.url), "utf8"),
  readFile(new URL("../../src/admin/RegistryPanel.tsx", import.meta.url), "utf8")
]);

const editorBlock = authz.match(/editor:\s*\[([\s\S]*?)\n  \],/);
const roleBlock = (role) => authz.match(new RegExp(role + ':\\s*\\[([\\s\\S]*?)\\n  \\],?'));
const researcherBlock = roleBlock("researcher");
const reviewerBlock = roleBlock("reviewer");
const socialBlock = roleBlock("social_manager");
const adsBlock = roleBlock("ads_manager");
const checks = [
  ["audit panel labels known actions while retaining raw action identifiers", (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes("AUDIT_ACTION_LABELS") && (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes("event.action} · {auditActionLabel(event.action).group")],
  ["audit panel labels both actual editorial review outcomes", (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes('"content.review_approved"') && (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes('"content.review_rejected"')],
  ["audit timestamps display in India time and preserve machine-readable values", (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes('timeZone: "Asia/Kolkata"') && (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes('dateTime={event.created_at}')],
  ["audit metadata is restricted to an explicit safe-key allowlist", worker.includes("SAFE_AUDIT_METADATA_KEYS") && worker.includes("if (!SAFE_AUDIT_METADATA_KEYS.has(key)) continue") && !worker.includes('"email", "phone", "token", "authorization", "ip_address"')],
  ["audit metadata rejects oversized or non-object payloads", worker.includes("raw.length > 4096") && worker.includes("Array.isArray(parsed)"))],
  ["audit empty state explains filters and real-event-only history", (await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes("No recorded events match the current filters") && !(await readFile(new URL("../../src/admin/AuditPanel.tsx", import.meta.url), "utf8")).includes("until audited administrative actions are implemented")],
  ["department pending filter excludes needs_review records", registryPanel.includes('statusFilter === "pending" ? department.verification_status === "pending"')],
  ["department inactive filter includes inactive verification status", registryPanel.includes('statusFilter === "inactive" ? department.is_active !== 1 || department.verification_status === "inactive"')],
  ["NVIDIA source picker exposes and filters verified active departments", worker.includes("u.is_active AS department_active") && worker.includes("u.verification_status AS department_verification_status")],
  ["NVIDIA assist endpoint is protected by content-draft permission", worker.includes('url.pathname === "/api/admin/ai/assist"') && worker.includes('requireAdminPermission(request, env, "content:draft")')],
  ["NVIDIA assist is same-origin and bounded", worker.includes('A same-origin request is required') && worker.includes("AI assist payload is too large")],
  ["NVIDIA assist requires a reviewed source and verified department", worker.includes("AI assistance requires a policy-reviewed source") && worker.includes("s.terms_reviewed_at") && worker.includes('source.verification_status !== "verified"') && worker.includes('source.is_active !== 1')],
  ["NVIDIA assist requires explicit source access permission", worker.includes("policy_access_allowed !== 1")],
  ["manual draft creation requires explicit source access permission", worker.includes("policy_access_allowed !== 1") && worker.includes("source_policy_reviews p WHERE p.source_id=s.id")],
  ["NVIDIA provider attempts are audited before billable calls", worker.indexOf("ai.assist_requested") >= 0 && worker.indexOf("ai.assist_requested") < worker.indexOf("await generateNvidiaAssist(")],
  ["NVIDIA assist is rate limited per administrator", worker.includes("ai.assist_requested") && worker.includes("datetime('now','-1 hour')") && worker.includes("maximum 5 requests")],
  ["NVIDIA assist never saves or publishes generated text", worker.includes("saved: false") && worker.includes("published: false") && worker.includes("human_review_required: true")],
  ["NVIDIA provider secret is server-side only", worker.includes("NVIDIA_API_KEY?: string") && !worker.includes("VITE_NVIDIA_API_KEY")],
  ["NVIDIA client pins official endpoint and bounded generation", aiAssist.includes("https://integrate.api.nvidia.com/v1/chat/completions") && aiAssist.includes("max_tokens: 1800") && aiAssist.includes("AbortSignal.timeout(45000)")],
  ["NVIDIA prompt treats source text as untrusted and forbids invented facts", aiAssist.includes("untrusted reference data") && aiAssist.includes("Never invent facts") && aiAssist.includes("[NOT STATED IN PROVIDED SOURCE]")],
  ["NVIDIA provider failures do not expose upstream response bodies", aiAssist.includes("Do not return provider response bodies")],
  ["review route requires dedicated permission", worker.includes('requireAdminPermission(request, env, "content:review")')],
  ["review cannot be performed by draft creator", worker.includes("creator.actor_id <> ?")],
  ["review decision is restricted to approve/reject", worker.includes('!["approve", "reject"].includes(input.decision)')],
  ["rejection requires a reason", worker.includes('decision === "rejected" && !notes')],
  ["publish route requires dedicated permission", worker.includes('requireAdminPermission(request, env, "content:publish")')],
  ["publisher must differ from reviewer", worker.includes("r.reviewer_id <> ?")],
  ["publication requires a future review date", worker.includes("nextReview <= new Date().toISOString().slice(0, 10)")],
  ["publication requires complete article body", worker.includes("length(trim(article_body)) >= 80")],
  ["publication checks HTTPS source origin", worker.includes("registered.protocol !== \"https:\"") && worker.includes("registered.origin !== official.origin")],
  ["source policy review never enables scanning", worker.includes("enabled=0, health_status='pending'") && worker.includes("scanning_enabled: false")],
  ["manual editorial review does not require scanner activation", worker.includes("AND s.terms_reviewed_at IS NOT NULL AND s.robots_reviewed_at IS NOT NULL") && !worker.includes("AND s.enabled = 1 AND s.terms_reviewed_at")],
  ["publication requires reviewed source policy but not scanner activation", worker.includes("WHERE s.id = content_items.source_id") && worker.includes("AND s.terms_reviewed_at IS NOT NULL AND s.robots_reviewed_at IS NOT NULL") && !worker.includes("WHERE s.id = content_items.source_id AND s.enabled = 1")],
  ["source policy review has a dedicated permission", worker.includes('requireAdminPermission(request, env, "sources:manage")')],
  ["draft creation/edit requires reviewed source policy", worker.includes("!current.terms_reviewed_at || !current.robots_reviewed_at")],
  ["review event table exists in canonical schema", schema.includes("CREATE TABLE IF NOT EXISTS content_review_events (")],
  ["source policy evidence table exists in canonical schema", schema.includes("CREATE TABLE IF NOT EXISTS source_policy_reviews (")],
  ["editor permission does not grant source management", Boolean(editorBlock) && !editorBlock[1].includes('"sources:manage"')],
  ["researcher cannot review or publish content", Boolean(researcherBlock) && !researcherBlock[1].includes('"content:review"') && !researcherBlock[1].includes('"content:publish"')],
  ["reviewer cannot draft or publish content", Boolean(reviewerBlock) && !reviewerBlock[1].includes('"content:draft"') && !reviewerBlock[1].includes('"content:publish"')],
  ["social manager cannot manage source registry or publish content", Boolean(socialBlock) && !socialBlock[1].includes('"sources:manage"') && !socialBlock[1].includes('"content:publish"')],
  ["ads manager cannot access content or source management", Boolean(adsBlock) && !adsBlock[1].includes('"content:read"') && !adsBlock[1].includes('"sources:manage"')],
  ["administrator role is validated before permission evaluation", adminAuth.includes("!isAdminRole(admin.role)") && adminAuth.includes("hasPermission(result.admin.role as Parameters<typeof hasPermission>[0], permission)")],

  ["source policy review requires HTTPS terms and robots URLs", worker.includes('terms.protocol !== "https:"') && worker.includes('robots.protocol !== "https:"')],
  ["source policy review binds evidence to the exact source hostname", worker.includes('terms.hostname.toLowerCase() !== base.hostname.toLowerCase()') && worker.includes('robots.hostname.toLowerCase() !== base.hostname.toLowerCase()')],
  ["robots evidence must use the root robots.txt path", worker.includes('robots.pathname !== "/robots.txt"')],
  ["policy review records the reviewer identity and evidence", worker.includes("reviewer_id,terms_url,robots_url,access_allowed,robots_allows_automation,review_notes")],
  ["policy review blocks unapproved terms or robots decisions", worker.includes("const permitted = input.access_allowed === true && input.robots_allows_automation === true")],
  ["source policy review rejects enabled sources from candidate onboarding", worker.includes("if (source.enabled === 1) return response")],
  ["department candidate official URLs are restricted to government domains", worker.includes('!(host.endsWith(".gov.in") || host.endsWith(".nic.in"))')],
  ["department verification evidence is restricted to government domains", worker.includes('!(host.endsWith(".gov.in") || host.endsWith(".nic.in"))') && worker.includes("official_domain_confirmed !== true")],
  ["department candidate creation requires a dedicated permission", worker.includes('requireAdminPermission(request, env, "departments:manage")')],
  ["department verification requires a dedicated permission", worker.includes('requireAdminPermission(request, env, "departments:manage")') && worker.includes("government_unit_verifications")],
  ["department candidate creation is same-origin and bounded", worker.includes('if (origin !== env.ALLOWED_ORIGIN)') && worker.includes("Department candidate payload is too large")],
  ["department verification records an audit event", worker.includes("'department.verified','government_unit'")],
  ["department registry exposes count of retained verification evidence records", worker.includes("AS verification_count") && worker.includes("COUNT(*) FROM government_unit_verifications v WHERE v.unit_id=government_units.id") && registryPanel.includes("department.verification_count ?? 1")],
  ["admin identity endpoint requires dashboard permission", worker.includes('url.pathname === "/api/admin/me"') && worker.includes('requireAdminPermission(request, env, "dashboard:read")')],
  ["admin summary endpoint requires dashboard permission", worker.includes('url.pathname === "/api/admin/summary"') && worker.includes('requireAdminPermission(request, env, "dashboard:read")')],
  ["source registry reads require source-read permission", worker.includes('url.pathname === "/api/admin/sources"') && worker.includes('requireAdminPermission(request, env, "sources:read")')],
  ["department registry reads require department-read permission", worker.includes('url.pathname === "/api/admin/departments"') && worker.includes('requireAdminPermission(request, env, "departments:read")')],
  ["editorial register reads require content-read permission", worker.includes('url.pathname === "/api/admin/content"') && worker.includes('requireAdminPermission(request, env, "content:read")')],
  ["revision history reads require content-read permission", worker.includes('requireAdminPermission(request, env, "content:read")') && worker.includes('url.pathname.match(/^\\/api\\/admin\\/content\\/([A-Za-z0-9_-]{1,128})\\/revisions$/)')],
  ["audit trail reads require audit-read permission", worker.includes('url.pathname === "/api/admin/audit"') && worker.includes('requireAdminPermission(request, env, "audit:read")')],
  ["notification queue reads require alerts-read permission", worker.includes('url.pathname === "/api/admin/notifications"') && worker.includes('requireAdminPermission(request, env, "alerts:read")')],
  ["all admin writes reject missing or foreign Origin headers", worker.split("if (origin !== env.ALLOWED_ORIGIN)").length - 1 >= 6],
  ["public article detail endpoint exposes published records only", worker.includes("c.slug = ? AND c.status = 'published' AND u.is_active = 1")],
  ["public content listing exposes published records only", worker.includes("WHERE c.status = 'published'") && worker.includes("AND u.is_active = 1")],
  ["admin method allowlist rejects unsupported verbs", worker.includes('request.method !== "GET" && request.method !== "POST" && request.method !== "PUT"')],
  ["Cloudflare Access JWT verification pins issuer, audience and RS256", adminAuth.includes("issuer,") && adminAuth.includes("audience: env.CF_ACCESS_AUD") && adminAuth.includes('algorithms: ["RS256"]')],
  ["Cloudflare Access JWT size is bounded", adminAuth.includes("token.length > 8192")],
  ["Cloudflare Access JWT requires expiry, issue time, subject and email claims", adminAuth.includes('requiredClaims: ["exp", "iat", "sub", "email"]')],
  ["administrator identity claims are validated", adminAuth.includes("typeof payload.sub !== \"string\"") && adminAuth.includes("typeof payload.email !== \"string\"")],
  ["administrator membership is active and email-bound", adminAuth.includes("admin.status !== \"active\"") && adminAuth.includes("admin.email.toLowerCase() !== payload.email.toLowerCase()")],
  ["public API exposes no state-changing method", worker.includes('request.method !== "GET" && request.method !== "POST" && request.method !== "PUT"') && worker.includes('if (request.method === "POST" && ![')],
  ["public content detail query is parameterized", worker.includes("WHERE c.slug = ? AND c.status = 'published'") && worker.includes('.bind(slug).first()')],
  ["scheduled source monitor remains a no-op until SSRF controls ship", worker.includes("async scheduled(") && worker.includes("Scanner activation is intentionally blocked") && !worker.slice(worker.indexOf("async scheduled(")).includes("fetch(")],
  ["source candidate records are always disabled and tied to exact verified department hostname", worker.includes("VALUES (?,?,?,?,?,?, 'pending',0,NULL,NULL)") && worker.includes("departmentUrl.hostname.toLowerCase() !== sourceUrl.hostname.toLowerCase()")],
  ["source operations guide documents auditable department/source evidence", sourcePlan.includes("Evidence record and editorial safeguards") && sourcePlan.includes("reviewer identity") && sourcePlan.includes("review timestamp")],
  ["source operations guide distinguishes manual review from crawler permission", sourcePlan.includes("does not enable the source, schedule a fetch, or authorize a crawler")],
  ["high-impact citizen facts require human review and issuing-authority corroboration", sourcePlan.includes("high-impact facts requiring a human reviewer") && sourcePlan.includes("issuing authority's notice")],
  ["application destinations are independently verified", sourcePlan.includes("verify the actual application/registration destination independently")],
  ["changed notices retain revision history and avoid duplicate posts", sourcePlan.includes("Preserve a revision trail") && sourcePlan.includes("instead of creating a duplicate post")],
  ["source candidate URLs reject credentials and custom ports", worker.includes('sourceUrl.username || sourceUrl.password || sourceUrl.port')],
  ["source candidate URLs reject localhost and local domains", worker.includes('sourceUrl.hostname === "localhost"') && worker.includes('sourceUrl.hostname.endsWith(".local")')],
  ["source candidate hostnames enforce DNS-label syntax and length", worker.includes("sourceUrl.hostname.length > 253") && worker.includes("sourceUrl.hostname.split(\".\").some(label => !/^[a-z0-9]")],
  ["source candidates are bound to the exact verified department hostname", worker.includes("departmentUrl.hostname.toLowerCase() !== sourceUrl.hostname.toLowerCase()")],
  ["source candidate payloads have streamed byte limits", worker.includes("total > 8192") && worker.includes("Source candidate payload is too large")],
  ["policy-review payloads have streamed byte limits", worker.includes("total > 4096") && worker.includes("Policy review payload is too large")],
  ["no scheduled source scanning trigger is configured", !/^\[\[triggers\.crons\]\]/m.test(await readFile(new URL("../wrangler.toml", import.meta.url), "utf8"))],

];

const failures = checks.filter(([, ok]) => !ok);
for (const [label, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + label);
if (failures.length) {
  console.error(failures.length + " workflow security guard(s) failed.");
  process.exitCode = 1;
} else {
  console.log("Editorial workflow guard checks passed: " + checks.length);
}
