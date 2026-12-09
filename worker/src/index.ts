import { requireAdminPermission } from "./admin-auth";
import { generateNvidiaAssist, type AssistLanguage, type AssistTask } from "./ai-assist";
export interface Env {
  DB: D1Database;
  ENVIRONMENT: string;
  ALLOWED_ORIGIN: string;
  PUBLIC_SITE_URL?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  NVIDIA_API_KEY?: string;
  NVIDIA_MODEL?: string;
}

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
};

function response(body: unknown, status = 200, origin?: string): Response {
  const headers = new Headers(jsonHeaders);
  if (origin) headers.set("access-control-allow-origin", origin);
  headers.set("vary", "Origin");
  return new Response(JSON.stringify(body), { status, headers });
}

const SAFE_AUDIT_METADATA_KEYS = new Set([
  "status", "from_status", "to_status", "content_type", "risk_level",
  "reason_code", "source_name", "fields_changed", "outcome",
  "revision_number", "count"
]);

function safeAuditMetadata(raw: unknown): Record<string, string | number | boolean | string[]> | null {
  if (typeof raw !== "string" || raw.length > 4096) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const safe: Record<string, string | number | boolean | string[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!SAFE_AUDIT_METADATA_KEYS.has(key)) continue;
      if (typeof value === "string" && value.length <= 160) safe[key] = value;
      else if (typeof value === "number" && Number.isFinite(value)) safe[key] = value;
      else if (typeof value === "boolean") safe[key] = value;
      else if (key === "fields_changed" && Array.isArray(value) && value.length <= 20 && value.every(entry => typeof entry === "string" && entry.length <= 60)) safe[key] = value as string[];
    }
    return safe;
  } catch { return null; }
}

function isAllowedOrigin(request: Request, env: Env): boolean {
  const origin = request.headers.get("Origin");
  return !origin || origin === env.ALLOWED_ORIGIN;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") ?? undefined;

    if (!isAllowedOrigin(request, env)) {
      return response({ error: "Origin not allowed" }, 403);
    }

    if (request.method === "OPTIONS") {
      const headers = new Headers(jsonHeaders);
      headers.set("access-control-allow-origin", origin ?? env.ALLOWED_ORIGIN);
      headers.set("access-control-allow-methods", "GET, POST, PUT, OPTIONS");
      headers.set("access-control-allow-headers", "Content-Type");
      headers.set("access-control-max-age", "600");
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "GET" && request.method !== "POST" && request.method !== "PUT") {
      return response({ error: "Method not allowed" }, 405, origin);
    }
    if (request.method === "POST" && !["/api/admin/content", "/api/admin/sources", "/api/admin/departments", "/api/admin/ai/assist"].includes(url.pathname) && !/^\/api\/admin\/content\/[A-Za-z0-9_-]{1,128}\/(review|publish)$/.test(url.pathname) && !/^\/api\/admin\/sources\/[A-Za-z0-9_-]{1,128}\/policy-review$/.test(url.pathname) && !/^\/api\/admin\/departments\/[A-Za-z0-9_-]{1,128}\/verify$/.test(url.pathname)) {
      return response({ error: "Method not allowed" }, 405, origin);
    }
    if (request.method === "PUT" && !/^\/api\/admin\/content\/[A-Za-z0-9_-]{1,128}$/.test(url.pathname)) {
      return response({ error: "Method not allowed" }, 405, origin);
    }

    if (url.pathname === "/api/v1/sitemap.xml") {
      if (!env.PUBLIC_SITE_URL) {
        return new Response("Sitemap hostname is not configured.", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
        });
      }
      let site: URL;
      try {
        site = new URL(env.PUBLIC_SITE_URL);
        if (site.protocol !== "https:" || site.username || site.password || site.search || site.hash ||
            ["localhost", "127.0.0.1", "::1"].includes(site.hostname)) throw new Error("Invalid public site URL");
      } catch {
        return new Response("Sitemap hostname configuration is invalid.", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
        });
      }
      try {
        const rows = await env.DB.prepare(`
          SELECT c.slug, c.content_type, c.last_updated_at
          FROM content_items c
          JOIN government_units u ON u.id = c.unit_id
          WHERE c.status = 'published' AND u.is_active = 1
          ORDER BY COALESCE(c.last_updated_at, c.first_published_at) DESC
          LIMIT 50000
        `).all<{ slug: string; content_type: string; last_updated_at: string | null }>();
        const basePath = site.pathname.replace(/\/+$/, "");
        const escapeXml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
        const entries = (rows.results ?? []).flatMap(item => {
          if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)) return [];
          const route = item.content_type === "scheme" ? "/yojana/" : "/news/";
          const loc = escapeXml(site.origin + basePath + route + item.slug + "/");
          const lastmod = item.last_updated_at && /^\d{4}-\d{2}-\d{2}/.test(item.last_updated_at)
            ? `<lastmod>${escapeXml(item.last_updated_at.slice(0, 10))}</lastmod>` : "";
          return [`<url><loc>${loc}</loc>${lastmod}</url>`];
        });
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...entries,
          '</urlset>',
          ""
        ].join("\n");
        return new Response(xml, {
          status: 200,
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=300, s-maxage=300",
            "x-content-type-options": "nosniff",
            "referrer-policy": "no-referrer"
          }
        });
      } catch {
        return new Response("Published-content sitemap is temporarily unavailable.", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
        });
      }
    }

    if (url.pathname === "/api/health") {
      return response({
        ok: true,
        service: "basari-gov-portal-api",
        environment: env.ENVIRONMENT,
        timestamp: new Date().toISOString()
      }, 200, origin);
    }

    if (url.pathname === "/api/admin/me") {
      const auth = await requireAdminPermission(request, env, "dashboard:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      return response({
        admin: {
          id: auth.admin.id,
          email: auth.admin.email,
          display_name: auth.admin.display_name,
          role: auth.admin.role
        }
      }, 200, origin);
    }

    if (url.pathname === "/api/admin/sources" && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "sources:manage");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const length = Number(request.headers.get("content-length") ?? "0");
      if (length > 8192) return response({ error: "Source candidate payload is too large" }, 413, origin);
      let input: Record<string, unknown>;
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 8192) { await reader.cancel(); return response({ error: "Source candidate payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      const allowed = new Set(["unit_id", "source_name", "source_type", "source_url", "scan_interval_minutes"]);
      if (Object.keys(input).some(key => !allowed.has(key)) ||
          typeof input.unit_id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(input.unit_id) ||
          typeof input.source_name !== "string" || input.source_name.trim().length < 2 || input.source_name.trim().length > 180 ||
          typeof input.source_type !== "string" || !["website", "rss", "api", "pdf_index", "press_release", "gazette"].includes(input.source_type) ||
          typeof input.source_url !== "string" || input.source_url.length > 2048 ||
          !Number.isInteger(input.scan_interval_minutes) || (input.scan_interval_minutes as number) < 30 || (input.scan_interval_minutes as number) > 10080) {
        return response({ error: "Source candidate fields are invalid" }, 400, origin);
      }
      let sourceUrl: URL;
      try {
        sourceUrl = new URL(input.source_url);
        if (sourceUrl.protocol !== "https:" || sourceUrl.username || sourceUrl.password || sourceUrl.port ||
            sourceUrl.hostname.length > 253 || !sourceUrl.hostname.includes(".") || sourceUrl.hostname.endsWith(".") ||
            sourceUrl.hostname === "localhost" || sourceUrl.hostname.endsWith(".local") ||
            sourceUrl.hostname.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) throw new Error("Invalid HTTPS URL");
      } catch { return response({ error: "Source URL must be a valid public HTTPS URL without credentials or a custom port" }, 400, origin); }
      const department = await env.DB.prepare("SELECT id, official_url, is_active, verification_status FROM government_units WHERE id=? LIMIT 1")
        .bind(input.unit_id).first<{ id: string; official_url: string | null; is_active: number; verification_status: string }>();
      if (!department || department.is_active !== 1 || department.verification_status !== "verified" || !department.official_url) {
        return response({ error: "Choose an active, verified department with an official HTTPS website" }, 409, origin);
      }
      try {
        const departmentUrl = new URL(department.official_url);
        if (departmentUrl.protocol !== "https:" || departmentUrl.hostname.toLowerCase() !== sourceUrl.hostname.toLowerCase()) {
          return response({ error: "Candidate URL must use the exact verified department hostname" }, 400, origin);
        }
      } catch { return response({ error: "Department official website is invalid" }, 409, origin); }
      const id = crypto.randomUUID();
      try {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO source_registry (id,unit_id,source_type,source_url,source_name,scan_interval_minutes,health_status,enabled,terms_reviewed_at,robots_reviewed_at) VALUES (?,?,?,?,?,?, 'pending',0,NULL,NULL)")
            .bind(id, input.unit_id, input.source_type, sourceUrl.toString(), input.source_name.trim(), input.scan_interval_minutes),
          env.DB.prepare("INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,metadata_json) VALUES (?,?, 'source.candidate_created','source',?,?)")
            .bind(crypto.randomUUID(), auth.admin.id, id, JSON.stringify({ source_name: input.source_name.trim(), status: "disabled_candidate" }))
        ]);
        return response({ source: { id, source_name: input.source_name.trim(), source_type: input.source_type, source_url: sourceUrl.toString(), enabled: 0, health_status: "pending", terms_reviewed_at: null, robots_reviewed_at: null } }, 201, origin);
      } catch {
        return response({ error: "Source candidate could not be saved; the URL may already be registered" }, 409, origin);
      }
    }

    const sourceReviewMatch = url.pathname.match(/^\/api\/admin\/sources\/([A-Za-z0-9_-]{1,128})\/policy-review$/);
    if (sourceReviewMatch && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "sources:manage");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 4096) return response({ error: "Policy review payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 4096) { await reader.cancel(); return response({ error: "Policy review payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
      } catch { return response({ error: "Policy review payload could not be read" }, 400, origin); }
      let input: Record<string, unknown>;
      try {
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      const allowed = new Set(["terms_url", "robots_url", "access_allowed", "robots_allows_automation", "notes"]);
      if (Object.keys(input).some(key => !allowed.has(key)) ||
          typeof input.terms_url !== "string" || input.terms_url.length > 2048 ||
          typeof input.robots_url !== "string" || input.robots_url.length > 2048 ||
          typeof input.access_allowed !== "boolean" || typeof input.robots_allows_automation !== "boolean" ||
          typeof input.notes !== "string" || input.notes.trim().length < 20 || input.notes.trim().length > 1000) {
        return response({ error: "Policy URLs, both review decisions and a 20–1000 character review note are required" }, 400, origin);
      }
      const source = await env.DB.prepare("SELECT id, source_url, enabled FROM source_registry WHERE id=? LIMIT 1")
        .bind(sourceReviewMatch[1]).first<{ id: string; source_url: string; enabled: number }>();
      if (!source) return response({ error: "Source candidate not found" }, 404, origin);
      if (source.enabled === 1) return response({ error: "An enabled source cannot be re-reviewed through candidate onboarding" }, 409, origin);
      let base: URL, terms: URL, robots: URL;
      try {
        base = new URL(source.source_url);
        terms = new URL(input.terms_url);
        robots = new URL(input.robots_url);
        if (base.protocol !== "https:" || terms.protocol !== "https:" || robots.protocol !== "https:" ||
            base.username || base.password || terms.username || terms.password || robots.username || robots.password ||
            base.port || terms.port || robots.port || terms.hostname.toLowerCase() !== base.hostname.toLowerCase() ||
            terms.hostname.toLowerCase() !== base.hostname.toLowerCase() ||
            robots.hostname.toLowerCase() !== base.hostname.toLowerCase() ||
            robots.pathname !== "/robots.txt" || robots.search || robots.hash || terms.hash) throw new Error("Policy URL mismatch");
      } catch { return response({ error: "Terms and robots URLs must be HTTPS pages on the exact source hostname; robots URL must be /robots.txt" }, 400, origin); }
      const policyId = crypto.randomUUID();
      const auditId = crypto.randomUUID();
      const permitted = input.access_allowed === true && input.robots_allows_automation === true;
      try {
        const results = await env.DB.batch([
          env.DB.prepare("INSERT INTO source_policy_reviews (id,source_id,reviewer_id,terms_url,robots_url,access_allowed,robots_allows_automation,review_notes) VALUES (?,?,?,?,?,?,?,?)")
            .bind(policyId, source.id, auth.admin.id, terms.toString(), robots.toString(), input.access_allowed ? 1 : 0, input.robots_allows_automation ? 1 : 0, input.notes.trim()),
          env.DB.prepare("UPDATE source_registry SET terms_reviewed_at=?, robots_reviewed_at=?, enabled=0, health_status='pending', updated_at=CURRENT_TIMESTAMP WHERE id=?")
            .bind(permitted ? new Date().toISOString() : null, permitted ? new Date().toISOString() : null, source.id),
          env.DB.prepare("INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,metadata_json) VALUES (?,?, 'source.policy_reviewed','source',?,?)")
            .bind(auditId, auth.admin.id, source.id, JSON.stringify({ outcome: permitted ? "manual_review_passed_scanning_disabled" : "policy_blocked", reason_code: permitted ? "policy_review_recorded" : "automation_not_permitted" }))
        ]);
        if ((results[0]?.meta.changes ?? 0) !== 1 || (results[1]?.meta.changes ?? 0) !== 1) return response({ error: "Source policy review could not be recorded" }, 409, origin);
        return response({ id: policyId, policy_reviewed: permitted, enabled: 0, scanning_enabled: false }, 201, origin);
      } catch {
        return response({ error: "Source policy review could not be saved" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/sources") {
      const auth = await requireAdminPermission(request, env, "sources:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const rows = await env.DB.prepare(`
          SELECT s.id, s.source_name, s.source_type, s.source_url, s.scan_interval_minutes,
                 s.last_checked_at, s.next_check_at, s.last_success_at, s.last_http_status,
                 s.health_status, s.enabled, s.terms_reviewed_at, s.robots_reviewed_at,
                 (SELECT p.terms_url FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS reviewed_terms_url,
                 (SELECT p.robots_url FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS reviewed_robots_url,
                 (SELECT p.access_allowed FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_access_allowed,
                 (SELECT p.robots_allows_automation FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_robots_allowed,
                 (SELECT p.review_notes FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_review_notes,
                 (SELECT p.reviewed_at FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_reviewed_at,
                 (SELECT a.email FROM source_policy_reviews p JOIN admin_members a ON a.id=p.reviewer_id WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_reviewer_email,
                 u.name_en AS department_name, u.level, u.state_code, u.is_active AS department_active, u.verification_status AS department_verification_status
          FROM source_registry s
          JOIN government_units u ON u.id = s.unit_id
          ORDER BY s.enabled DESC, s.health_status, s.source_name
          LIMIT 200
        `).all();
        return response({ sources: rows.results, total: rows.results.length }, 200, origin);
      } catch {
        return response({ error: "Source registry is unavailable" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/departments" && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "departments:manage");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 4096) return response({ error: "Department candidate payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 4096) { await reader.cancel(); return response({ error: "Department candidate payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
      } catch { return response({ error: "Department candidate payload could not be read" }, 400, origin); }
      let input: Record<string, unknown>;
      try {
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      const allowed = new Set(["level", "state_code", "unit_type", "name_en", "name_hi", "official_url", "parent_id"]);
      const unitTypes = ["ministry", "department", "independent_department", "directorate", "agency", "attached_office", "commission", "statutory_body", "autonomous_body", "board", "institution", "psu", "other"];
      if (Object.keys(input).some(key => !allowed.has(key)) ||
          !["central", "state"].includes(String(input.level)) ||
          !unitTypes.includes(String(input.unit_type)) ||
          typeof input.name_en !== "string" || input.name_en.trim().length < 2 || input.name_en.trim().length > 180 ||
          (input.name_hi !== undefined && input.name_hi !== null && (typeof input.name_hi !== "string" || input.name_hi.trim().length > 180)) ||
          typeof input.official_url !== "string" || input.official_url.length > 2048 ||
          (input.parent_id !== undefined && input.parent_id !== null && (typeof input.parent_id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(input.parent_id)))) {
        return response({ error: "Department candidate fields are invalid" }, 400, origin);
      }
      const level = input.level as "central" | "state";
      const stateCode = input.state_code === null || input.state_code === undefined || input.state_code === "" ? null : input.state_code;
      if ((level === "central" && stateCode !== null) || (level === "state" && !["MP", "UP"].includes(String(stateCode)))) {
        return response({ error: "Central units must not have a state code; state units must use MP or UP" }, 400, origin);
      }
      let officialUrl: URL;
      try {
        officialUrl = new URL(input.official_url);
        const host = officialUrl.hostname.toLowerCase();
        if (officialUrl.protocol !== "https:" || officialUrl.username || officialUrl.password || officialUrl.port ||
            officialUrl.search || officialUrl.hash || !host.includes(".") || host.endsWith(".") ||
            host === "localhost" || host.endsWith(".local") || host.includes(":") ||
            !(host.endsWith(".gov.in") || host.endsWith(".nic.in")) ||
            host.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) throw new Error("Invalid official government hostname");
      } catch { return response({ error: "Official website must be an HTTPS .gov.in or .nic.in hostname without credentials or a custom port" }, 400, origin); }
      const parentId = typeof input.parent_id === "string" ? input.parent_id : null;
      if (parentId) {
        const parent = await env.DB.prepare("SELECT id, level, state_code, is_active FROM government_units WHERE id=? LIMIT 1")
          .bind(parentId).first<{ id: string; level: string; state_code: string | null; is_active: number }>();
        if (!parent || parent.is_active !== 1 || parent.level !== level || parent.state_code !== stateCode) {
          return response({ error: "Parent department must be active and in the same government region" }, 409, origin);
        }
      }
      const duplicate = await env.DB.prepare("SELECT id FROM government_units WHERE lower(official_url)=lower(?) OR (lower(name_en)=lower(?) AND state_code IS ?) LIMIT 1")
        .bind(officialUrl.toString(), input.name_en.trim(), stateCode).first();
      if (duplicate) return response({ error: "A department with this official URL or name is already registered" }, 409, origin);
      const id = crypto.randomUUID();
      const auditId = crypto.randomUUID();
      try {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO government_units (id,level,state_code,unit_type,name_en,name_hi,parent_id,official_url,is_active,verification_status) VALUES (?,?,?,?,?,?,?,?,1,'pending')")
            .bind(id, level, stateCode, input.unit_type, input.name_en.trim(), typeof input.name_hi === "string" && input.name_hi.trim() ? input.name_hi.trim() : null, parentId, officialUrl.toString()),
          env.DB.prepare("INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,metadata_json) VALUES (?,?, 'department.candidate_created','government_unit',?,?)")
            .bind(auditId, auth.admin.id, id, JSON.stringify({ status: "pending", reason_code: "awaiting_official_directory_verification" }))
        ]);
        return response({ department: { id, name_en: input.name_en.trim(), level, state_code: stateCode, verification_status: "pending" } }, 201, origin);
      } catch { return response({ error: "Department candidate could not be saved" }, 409, origin); }
    }

    const departmentVerifyMatch = url.pathname.match(/^\/api\/admin\/departments\/([A-Za-z0-9_-]{1,128})\/verify$/);
    if (departmentVerifyMatch && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "departments:manage");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 4096) return response({ error: "Verification payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 4096) { await reader.cancel(); return response({ error: "Verification payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
      } catch { return response({ error: "Verification payload could not be read" }, 400, origin); }
      let input: Record<string, unknown>;
      try {
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      if (Object.keys(input).some(key => !["evidence_url", "notes", "official_domain_confirmed"].includes(key)) ||
          typeof input.evidence_url !== "string" || input.evidence_url.length > 2048 ||
          typeof input.notes !== "string" || input.notes.trim().length < 20 || input.notes.trim().length > 1000 ||
          input.official_domain_confirmed !== true) {
        return response({ error: "Evidence URL, confirmation and 20–1000 character verification notes are required" }, 400, origin);
      }
      let evidence: URL;
      try {
        evidence = new URL(input.evidence_url);
        const host = evidence.hostname.toLowerCase();
        if (evidence.protocol !== "https:" || evidence.username || evidence.password || evidence.port ||
            evidence.search || evidence.hash || !(host.endsWith(".gov.in") || host.endsWith(".nic.in"))) throw new Error("Invalid evidence URL");
      } catch { return response({ error: "Evidence must be an HTTPS official government directory or department page on .gov.in or .nic.in" }, 400, origin); }
      const verificationId = crypto.randomUUID();
      const auditId = crypto.randomUUID();
      try {
        const results = await env.DB.batch([
          env.DB.prepare("INSERT INTO government_unit_verifications (id,unit_id,verifier_id,evidence_url,verification_notes) SELECT ?, id, ?, ?, ? FROM government_units WHERE id=? AND is_active=1 AND verification_status IN ('pending','needs_review')")
            .bind(verificationId, auth.admin.id, evidence.toString(), input.notes.trim(), departmentVerifyMatch[1]),
          env.DB.prepare("UPDATE government_units SET verification_status='verified', updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_active=1 AND verification_status IN ('pending','needs_review') AND EXISTS (SELECT 1 FROM government_unit_verifications v WHERE v.id=? AND v.unit_id=government_units.id AND v.verifier_id=?)")
            .bind(departmentVerifyMatch[1], verificationId, auth.admin.id),
          env.DB.prepare("INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,metadata_json) SELECT ?, ?, 'department.verified','government_unit',?,? WHERE EXISTS (SELECT 1 FROM government_unit_verifications v WHERE v.id=? AND v.unit_id=?)")
            .bind(auditId, auth.admin.id, departmentVerifyMatch[1], JSON.stringify({ status: "verified", reason_code: "official_directory_checked" }), verificationId, departmentVerifyMatch[1])
        ]);
        if ((results[0]?.meta.changes ?? 0) !== 1 || (results[1]?.meta.changes ?? 0) !== 1) {
          return response({ error: "Department is not pending verification or the evidence could not be recorded" }, 409, origin);
        }
        return response({ id: verificationId, verification_status: "verified" }, 200, origin);
      } catch { return response({ error: "Department verification could not be recorded" }, 503, origin); }
    }

    if (url.pathname === "/api/admin/departments") {
      const auth = await requireAdminPermission(request, env, "departments:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const rows = await env.DB.prepare(`
          SELECT id, level, state_code, unit_type, name_en, name_hi, official_url,
                 verification_status, is_active,
                 (SELECT v.evidence_url FROM government_unit_verifications v WHERE v.unit_id=government_units.id ORDER BY v.verified_at DESC LIMIT 1) AS verification_evidence_url,
                 (SELECT v.verification_notes FROM government_unit_verifications v WHERE v.unit_id=government_units.id ORDER BY v.verified_at DESC LIMIT 1) AS verification_notes,
                 (SELECT v.verified_at FROM government_unit_verifications v WHERE v.unit_id=government_units.id ORDER BY v.verified_at DESC LIMIT 1) AS verified_at,
                 (SELECT COUNT(*) FROM government_unit_verifications v WHERE v.unit_id=government_units.id) AS verification_count,
                 (SELECT a.email FROM government_unit_verifications v JOIN admin_members a ON a.id=v.verifier_id WHERE v.unit_id=government_units.id ORDER BY v.verified_at DESC LIMIT 1) AS verified_by_email
          FROM government_units
          ORDER BY level, state_code, unit_type, name_en
          LIMIT 500
        `).all();
        return response({ departments: rows.results, total: rows.results.length }, 200, origin);
      } catch {
        return response({ error: "Department registry is unavailable" }, 503, origin);
      }
    }

    const editMatch = url.pathname.match(/^\/api\/admin\/content\/([A-Za-z0-9_-]{1,128})$/);
    if (editMatch && request.method === "PUT") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "content:draft");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const length = Number(request.headers.get("content-length") ?? "0");
      if (length > 32768) return response({ error: "Draft update is too large" }, 413, origin);
      let input: Record<string, unknown>;
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          totalBytes += part.value.byteLength;
          if (totalBytes > 32768) { await reader.cancel(); return response({ error: "Draft update is too large" }, 413, origin); }
          chunks.push(part.value);
        }
        const bytes = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      const allowed = new Set(["expected_revision", "title", "title_hi", "slug", "summary", "summary_hi", "article_body", "details_json", "official_source_url", "announcement_date"]);
      if (Object.keys(input).some(key => !allowed.has(key)) || !Number.isInteger(input.expected_revision) || (input.expected_revision as number) < 1) {
        return response({ error: "Unsupported fields or invalid expected_revision" }, 400, origin);
      }
      const current = await env.DB.prepare("SELECT c.id, c.title, c.title_hi, c.slug, c.summary, c.summary_hi, c.article_body, c.details_json, c.official_source_url, c.announcement_date, c.status, s.source_url, s.enabled, s.terms_reviewed_at, s.robots_reviewed_at, u.is_active, u.verification_status, (SELECT COALESCE(MAX(revision_number),0) FROM content_revisions WHERE content_id=c.id) AS revision_number FROM content_items c JOIN source_registry s ON s.id=c.source_id JOIN government_units u ON u.id=c.unit_id WHERE c.id=? LIMIT 1")
        .bind(editMatch[1]).first<Record<string, unknown>>();
      if (!current) return response({ error: "Draft not found" }, 404, origin);
      if (current.status !== "drafted") return response({ error: "Only unpublished drafted records can be edited" }, 409, origin);
      if (current.revision_number !== input.expected_revision) return response({ error: "Draft changed; refresh before editing" }, 409, origin);
      if (!current.terms_reviewed_at || !current.robots_reviewed_at || current.is_active !== 1 || current.verification_status !== "verified") {
        return response({ error: "The linked official source is no longer approved" }, 409, origin);
      }
      const next: Record<string, string | null> = {
        title: current.title as string, title_hi: current.title_hi as string | null, slug: current.slug as string,
        summary: current.summary as string | null, summary_hi: current.summary_hi as string | null, article_body: current.article_body as string | null,
        details_json: current.details_json as string | null, official_source_url: current.official_source_url as string, announcement_date: current.announcement_date as string | null
      };
      const limits: Record<string, number> = { title: 240, title_hi: 240, slug: 120, summary: 1500, summary_hi: 1500, article_body: 20000, details_json: 12000, official_source_url: 2048, announcement_date: 10 };
      for (const [key, max] of Object.entries(limits)) {
        if (!(key in input)) continue;
        const value = input[key];
        if (value === null || value === "") { next[key] = null; continue; }
        if (typeof value !== "string" || value.trim().length === 0 || value.length > max) return response({ error: "Invalid field: " + key }, 400, origin);
        next[key] = value.trim();
      }
      if (next.details_json) {
        try {
          const parsed: unknown = JSON.parse(next.details_json);
          const allowedKeys = new Set(["eligibility", "benefits", "documents", "applicationSteps", "importantDates", "vacancies", "qualifications", "ageLimit", "fees", "examDates", "resultInstructions"]);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
              Object.entries(parsed).some(([key, value]) => !allowedKeys.has(key) || !Array.isArray(value) ||
                value.length > 30 || value.some(entry => typeof entry !== "string" || entry.length > 500))) throw new Error("Invalid details");
          next.details_json = JSON.stringify(parsed);
        } catch { return response({ error: "Structured details must be valid JSON using only the documented fields and text arrays" }, 400, origin); }
      }
      if (!next.title || !next.slug || !next.official_source_url || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(next.slug)) return response({ error: "Title, slug and a valid slug are required" }, 400, origin);
      const duplicateSlug = await env.DB.prepare("SELECT 1 AS present FROM content_items WHERE slug = ? AND id <> ? LIMIT 1")
        .bind(next.slug, editMatch[1]).first();
      if (duplicateSlug) return response({ error: "This article slug is already used by another record" }, 409, origin);
      if (next.announcement_date) {
        const date = new Date(next.announcement_date + "T00:00:00Z");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(next.announcement_date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== next.announcement_date) return response({ error: "Announcement date must be a real YYYY-MM-DD date" }, 400, origin);
      }
      try {
        const sourceUrl = new URL(current.source_url as string);
        const officialUrl = new URL(next.official_source_url);
        if (sourceUrl.protocol !== "https:" || officialUrl.protocol !== "https:" || officialUrl.username || officialUrl.password || sourceUrl.origin !== officialUrl.origin) throw new Error("Invalid source");
      } catch { return response({ error: "Official source must remain on the reviewed HTTPS hostname" }, 400, origin); }
      const changed = Object.keys(next).filter(key => next[key] !== (current[key] ?? null));
      if (!changed.length) return response({ error: "No changes supplied" }, 400, origin);
      const revision = (input.expected_revision as number) + 1;
      const snapshot = JSON.stringify({ title: current.title, title_hi: current.title_hi, slug: current.slug, summary: current.summary, summary_hi: current.summary_hi, article_body: current.article_body, details_json: current.details_json, official_source_url: current.official_source_url, announcement_date: current.announcement_date });
      try {
        const results = await env.DB.batch([
          env.DB.prepare("INSERT INTO content_revisions (id,content_id,revision_number,change_summary,snapshot_json) SELECT ?,id,?,?,? FROM content_items WHERE id=? AND status='drafted' AND (SELECT COALESCE(MAX(revision_number),0) FROM content_revisions WHERE content_id=?)=?")
            .bind(crypto.randomUUID(), revision, "Draft edited: " + changed.join(", "), snapshot, editMatch[1], editMatch[1], input.expected_revision),
          env.DB.prepare("UPDATE content_items AS c SET title=?,title_hi=?,slug=?,summary=?,summary_hi=?,article_body=?,details_json=?,official_source_url=?,announcement_date=?,updated_at=CURRENT_TIMESTAMP WHERE c.id=? AND c.status='drafted' AND (SELECT COALESCE(MAX(revision_number),0) FROM content_revisions WHERE content_id=c.id)=?")
            .bind(next.title, next.title_hi, next.slug, next.summary, next.summary_hi, next.article_body, next.details_json, next.official_source_url, next.announcement_date, editMatch[1], revision),
          env.DB.prepare("INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,metadata_json) SELECT ?,?,'content.draft_edited','content_item',?,? WHERE EXISTS (SELECT 1 FROM content_revisions WHERE content_id=? AND revision_number=?)")
            .bind(crypto.randomUUID(), auth.admin.id, editMatch[1], JSON.stringify({ status: "drafted", revision_number: revision, fields_changed: changed }), editMatch[1], revision)
        ]);
        if (!results[0]?.meta?.changes || !results[1]?.meta?.changes || !results[2]?.meta?.changes) return response({ error: "Draft changed concurrently; refresh before retrying" }, 409, origin);
        return response({ item: { id: editMatch[1], status: "drafted", revision_number: revision, fields_changed: changed } }, 200, origin);
      } catch { return response({ error: "Draft update failed; nothing was published" }, 503, origin); }
    }

    if (url.pathname === "/api/admin/ai/assist" && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
        return response({ error: "Content-Type must be application/json" }, 415, origin);
      }
      const auth = await requireAdminPermission(request, env, "content:draft");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      if (!env.NVIDIA_API_KEY) return response({ error: "AI drafting is not configured yet" }, 503, origin);

      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 20000) return response({ error: "AI assist payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 20000) { await reader.cancel(); return response({ error: "AI assist payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
      } catch { return response({ error: "AI assist payload could not be read" }, 400, origin); }
      let input: Record<string, unknown>;
      try {
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }

      const allowed = new Set(["source_id", "task", "language", "source_text", "context"]);
      if (Object.keys(input).some(key => !allowed.has(key))) return response({ error: "Unsupported AI assist field" }, 400, origin);
      const sourceId = typeof input.source_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.source_id) ? input.source_id : null;
      const task = input.task;
      const language = input.language;
      const sourceText = typeof input.source_text === "string" ? input.source_text.trim() : "";
      const context = input.context === undefined ? "" : typeof input.context === "string" ? input.context.trim() : null;
      if (!sourceId || !["article_draft", "summary", "seo"].includes(String(task)) ||
          !["hi", "en", "both"].includes(String(language)) || sourceText.length < 100 ||
          sourceText.length > 14000 || context === null || context.length > 500) {
        return response({ error: "Provide a reviewed source, supported task/language and source text between 100 and 14000 characters" }, 400, origin);
      }

      try {
        const source = await env.DB.prepare(`
          SELECT s.source_url, s.terms_reviewed_at, s.robots_reviewed_at,
                 (SELECT p.access_allowed FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_access_allowed,
                 u.is_active, u.verification_status
          FROM source_registry s
          JOIN government_units u ON u.id = s.unit_id
          WHERE s.id = ? LIMIT 1
        `).bind(sourceId).first<{
          source_url: string; terms_reviewed_at: string | null; robots_reviewed_at: string | null;
          policy_access_allowed: number | null; is_active: number; verification_status: string;
        }>();
        if (!source || !source.terms_reviewed_at || !source.robots_reviewed_at || source.policy_access_allowed !== 1 ||
            source.is_active !== 1 || source.verification_status !== "verified") {
          return response({ error: "AI assistance requires a policy-reviewed source and verified active department" }, 409, origin);
        }
        const recent = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM audit_events WHERE actor_id = ? AND action = 'ai.assist_requested' AND created_at >= datetime('now','-1 hour')"
        ).bind(auth.admin.id).first<{ total: number }>();
        if ((recent?.total ?? 0) >= 5) return response({ error: "AI assist limit reached: maximum 5 requests per administrator per hour" }, 429, origin);

        // Count every provider attempt, including failures, before the billable call.
        await env.DB.prepare(
          "INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,metadata_json) VALUES (?,?, 'ai.assist_requested','source',?,?)"
        ).bind(crypto.randomUUID(), auth.admin.id, sourceId, JSON.stringify({ outcome: "provider_attempt", content_type: task })).run();
        const draft = await generateNvidiaAssist(
          env,
          task as AssistTask,
          language as AssistLanguage,
          sourceText,
          [context, "Official source URL: " + source.source_url].filter(Boolean).join("\\n")
        );

        return response({
          draft,
          provider: "NVIDIA NIM",
          model: env.NVIDIA_MODEL?.trim() || "nvidia/nemotron-3-ultra-550b-a55b",
          saved: false,
          published: false,
          human_review_required: true
        }, 200, origin);
      } catch (error) {
        const code = error instanceof Error ? error.message : "AI_PROVIDER_REQUEST_FAILED";
        const status = code === "AI_PROVIDER_AUTH_FAILED" ? 502 : code === "AI_PROVIDER_RATE_LIMITED" ? 429 :
          code === "AI_PROVIDER_UNAVAILABLE" ? 504 : code.startsWith("AI_PROVIDER") ? 502 : 503;
        return response({ error: code.startsWith("AI_PROVIDER") ? code : "AI assistance is temporarily unavailable" }, status, origin);
      }
    }

    if (url.pathname === "/api/admin/content" && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) {
        return response({ error: "Content-Type must be application/json" }, 415, origin);
      }

      const auth = await requireAdminPermission(request, env, "content:draft");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);

      let payload: unknown;
      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 32768) return response({ error: "Draft payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          totalBytes += part.value.byteLength;
          if (totalBytes > 32768) {
            await reader.cancel();
            return response({ error: "Draft payload is too large" }, 413, origin);
          }
          chunks.push(part.value);
        }
        const bodyBytes = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) {
          bodyBytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        payload = JSON.parse(new TextDecoder().decode(bodyBytes));
      } catch {
        return response({ error: "Invalid JSON body" }, 400, origin);
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return response({ error: "A JSON object is required" }, 400, origin);
      }
      const input = payload as Record<string, unknown>;
      const readText = (key: string, max: number, required = false): string | null => {
        const value = input[key];
        if (value === undefined || value === null || value === "") return required ? null : null;
        if (typeof value !== "string" || value.trim().length === 0 || value.length > max) return null;
        return value.trim();
      };
      const sourceId = readText("source_id", 128, true);
      const type = readText("content_type", 32, true);
      const title = readText("title", 240, true);
      const titleHi = readText("title_hi", 240);
      const summary = readText("summary", 1500);
      const summaryHi = readText("summary_hi", 1500);
      const slug = readText("slug", 120, true);
      const articleBody = readText("article_body", 20000);
      const officialSource = readText("official_source_url", 2048, true);
      const announcementDate = readText("announcement_date", 10);
      const allowedTypes = ["scheme", "recruitment", "result", "notice", "news", "service_update", "other"];
      if (!sourceId || !type || !allowedTypes.includes(type) || !title || !slug || !officialSource) {
        return response({ error: "Required fields or content type are invalid" }, 400, origin);
      }
      if (["title_hi", "summary", "summary_hi", "article_body", "announcement_date"].some(key =>
        input[key] !== undefined && input[key] !== null && input[key] !== "" && readText(key, key === "article_body" ? 20000 : key === "summary" || key === "summary_hi" ? 1500 : key === "announcement_date" ? 10 : 240) === null
      )) return response({ error: "A text field is invalid or exceeds its limit" }, 400, origin);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return response({ error: "Slug must use lowercase letters, numbers and single hyphens" }, 400, origin);
      if (announcementDate) {
        const parsedDate = new Date(announcementDate + "T00:00:00Z");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(announcementDate) ||
            !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== announcementDate) {
          return response({ error: "Announcement date must be a real date in YYYY-MM-DD format" }, 400, origin);
        }
      }
      let officialUrl: URL;
      try {
        officialUrl = new URL(officialSource);
        if (officialUrl.protocol !== "https:" || officialUrl.username || officialUrl.password) throw new Error("Invalid official URL");
      } catch {
        return response({ error: "Official source must be a valid HTTPS URL" }, 400, origin);
      }

      let detailsJson: string | null = null;
      if (input.details_json !== undefined && input.details_json !== null && input.details_json !== "") {
        if (typeof input.details_json !== "string" || input.details_json.length > 12000) {
          return response({ error: "Structured details must be JSON text under 12 KB" }, 400, origin);
        }
        try {
          const parsed: unknown = JSON.parse(input.details_json);
          const allowedKeys = new Set(["eligibility", "benefits", "documents", "applicationSteps", "importantDates", "vacancies", "qualifications", "ageLimit", "fees", "examDates", "resultInstructions"]);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
              Object.entries(parsed).some(([key, value]) => !allowedKeys.has(key) || !Array.isArray(value) ||
                value.length > 30 || value.some(entry => typeof entry !== "string" || entry.length > 500))) {
            return response({ error: "Structured details contain unsupported fields or values" }, 400, origin);
          }
          detailsJson = JSON.stringify(parsed);
        } catch {
          return response({ error: "Structured details JSON is invalid" }, 400, origin);
        }
      }

      const id = crypto.randomUUID();
      const revisionId = crypto.randomUUID();
      const auditId = crypto.randomUUID();
      try {
        const source = await env.DB.prepare(`
          SELECT s.unit_id, s.source_url, s.enabled, s.terms_reviewed_at, s.robots_reviewed_at,
                 (SELECT p.access_allowed FROM source_policy_reviews p WHERE p.source_id=s.id ORDER BY p.reviewed_at DESC LIMIT 1) AS policy_access_allowed,
                 u.is_active, u.verification_status
          FROM source_registry s
          JOIN government_units u ON u.id = s.unit_id
          WHERE s.id = ?
          LIMIT 1
        `).bind(sourceId).first<{
          unit_id: string; source_url: string; enabled: number; terms_reviewed_at: string | null;
          robots_reviewed_at: string | null; policy_access_allowed: number | null; is_active: number; verification_status: string;
        }>();
        if (!source || !source.terms_reviewed_at || !source.robots_reviewed_at || source.policy_access_allowed !== 1 ||
            source.is_active !== 1 || source.verification_status !== "verified") {
          return response({ error: "Drafts require recorded terms and robots reviews and a verified active department; source scanning may remain disabled" }, 409, origin);
        }
        let registeredUrl: URL;
        try { registeredUrl = new URL(source.source_url); } catch {
          return response({ error: "Registered source URL is invalid" }, 409, origin);
        }
        if (registeredUrl.protocol !== "https:" || registeredUrl.origin !== officialUrl.origin) {
          return response({ error: "Official source URL must use the reviewed source hostname" }, 400, origin);
        }
        const existingSlug = await env.DB.prepare("SELECT 1 AS present FROM content_items WHERE slug = ? LIMIT 1").bind(slug).first();
        if (existingSlug) return response({ error: "This article slug is already in use" }, 409, origin);
        const statements = [
          env.DB.prepare(`
            INSERT INTO content_items
              (id, unit_id, source_id, content_type, title, slug, summary, title_hi, summary_hi,
               article_body, details_json, official_source_url, announcement_date, status, risk_level)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'drafted', 'high')
          `).bind(id, source.unit_id, sourceId, type, title, slug, summary, titleHi, summaryHi,
            articleBody, detailsJson, officialUrl.toString(), announcementDate),
          env.DB.prepare(`
            INSERT INTO content_revisions (id, content_id, revision_number, change_summary, snapshot_json)
            VALUES (?, ?, 1, 'Initial draft created', ?)
          `).bind(revisionId, id, JSON.stringify({ title, title_hi: titleHi, slug, summary, summary_hi: summaryHi, article_body: articleBody, details_json: detailsJson, official_source_url: officialUrl.toString(), announcement_date: announcementDate })),
          env.DB.prepare(`
            INSERT INTO audit_events (id, actor_id, action, entity_type, entity_id, metadata_json)
            VALUES (?, ?, 'content.draft_created', 'content_item', ?, ?)
          `).bind(auditId, auth.admin.id, id, JSON.stringify({
            content_type: type, status: "drafted", risk_level: "high", revision_number: 1
          }))
        ];
        await env.DB.batch(statements);
        return response({ item: { id, slug, content_type: type, status: "drafted", risk_level: "high" } }, 201, origin);
      } catch {
        return response({ error: "Draft could not be created; no content was published" }, 503, origin);
      }
    }

    const reviewMatch = url.pathname.match(/^\/api\/admin\/content\/([A-Za-z0-9_-]{1,128})\/review$/);
    if (reviewMatch && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "content:review");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 2048) return response({ error: "Review payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 2048) { await reader.cancel(); return response({ error: "Review payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
      } catch { return response({ error: "Review payload could not be read" }, 400, origin); }
      let input: Record<string, unknown>;
      try {
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      if (Object.keys(input).some(key => !["decision", "notes"].includes(key)) ||
          (typeof input.decision !== "string" || !["approve", "reject"].includes(input.decision)) ||
          (input.notes !== undefined && input.notes !== null && (typeof input.notes !== "string" || input.notes.trim().length > 500))) {
        return response({ error: "Review decision or notes are invalid" }, 400, origin);
      }
      const decision = input.decision === "approve" ? "approved" : "rejected";
      const notes = typeof input.notes === "string" ? input.notes.trim() : null;
      if (decision === "rejected" && !notes) return response({ error: "A reason is required when rejecting a draft" }, 400, origin);
      const reviewId = crypto.randomUUID();
      const auditId = crypto.randomUUID();
      try {
        const results = await env.DB.batch([
          env.DB.prepare(`
            INSERT INTO content_review_events (id, content_id, reviewer_id, decision, notes)
            SELECT ?, c.id, ?, ?, ?
            FROM content_items c
            JOIN source_registry s ON s.id = c.source_id
            JOIN government_units u ON u.id = c.unit_id
            WHERE c.id = ? AND c.status = 'drafted'
              AND s.terms_reviewed_at IS NOT NULL AND s.robots_reviewed_at IS NOT NULL
              AND u.is_active = 1 AND u.verification_status = 'verified'
              AND EXISTS (SELECT 1 FROM audit_events creator WHERE creator.entity_id = c.id AND creator.action = 'content.draft_created' AND creator.actor_id IS NOT NULL AND creator.actor_id <> ?)
          `).bind(reviewId, auth.admin.id, decision, notes, reviewMatch[1], auth.admin.id),
          env.DB.prepare(`
            UPDATE content_items
            SET status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND status = 'drafted'
              AND EXISTS (SELECT 1 FROM content_review_events r WHERE r.id = ? AND r.content_id = content_items.id AND r.reviewer_id = ?)
          `).bind(decision, reviewMatch[1], reviewId, auth.admin.id),
          env.DB.prepare(`
            INSERT INTO audit_events (id, actor_id, action, entity_type, entity_id, metadata_json)
            SELECT ?, ?, ?, 'content_item', ?, ?
            WHERE EXISTS (SELECT 1 FROM content_review_events r WHERE r.id = ? AND r.content_id = ?)
          `).bind(auditId, auth.admin.id, decision === "approved" ? "content.review_approved" : "content.review_rejected",
            reviewMatch[1], JSON.stringify({ status: decision, reason_code: decision === "approved" ? "independent_review_passed" : "reviewer_rejected" }), reviewId, reviewMatch[1])
        ]);
        if ((results[0]?.meta.changes ?? 0) !== 1 || (results[1]?.meta.changes ?? 0) !== 1) {
          return response({ error: "Draft is no longer reviewable, its source is not approved, or the reviewer must be a different administrator from its creator" }, 409, origin);
        }
        return response({ id: reviewId, status: decision }, 200, origin);
      } catch {
        return response({ error: "Editorial review could not be recorded" }, 503, origin);
      }
    }

    const publishMatch = url.pathname.match(/^\/api\/admin\/content\/([A-Za-z0-9_-]{1,128})\/publish$/);
    if (publishMatch && request.method === "POST") {
      if (origin !== env.ALLOWED_ORIGIN) return response({ error: "A same-origin request is required" }, 403, origin);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return response({ error: "Content-Type must be application/json" }, 415, origin);
      const auth = await requireAdminPermission(request, env, "content:publish");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (declaredLength > 1024) return response({ error: "Publication payload is too large" }, 413, origin);
      const reader = request.body?.getReader();
      if (!reader) return response({ error: "A JSON request body is required" }, 400, origin);
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          if (total > 1024) { await reader.cancel(); return response({ error: "Publication payload is too large" }, 413, origin); }
          chunks.push(part.value);
        }
      } catch { return response({ error: "Publication payload could not be read" }, 400, origin); }
      let input: Record<string, unknown>;
      try {
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
        input = parsed as Record<string, unknown>;
      } catch { return response({ error: "Invalid JSON body" }, 400, origin); }
      const nextReview = input.next_review_at;
      if (Object.keys(input).some(key => key !== "next_review_at") || typeof nextReview !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(nextReview)) return response({ error: "A next review date in YYYY-MM-DD format is required" }, 400, origin);
      const nextDate = new Date(nextReview + "T00:00:00Z");
      if (!Number.isFinite(nextDate.getTime()) || nextDate.toISOString().slice(0, 10) !== nextReview ||
          nextReview <= new Date().toISOString().slice(0, 10)) return response({ error: "Next review date must be a valid future date" }, 400, origin);
      const existing = await env.DB.prepare(`
        SELECT c.status, c.official_source_url, s.source_url
        FROM content_items c JOIN source_registry s ON s.id = c.source_id
        WHERE c.id = ? LIMIT 1
      `).bind(publishMatch[1]).first<{ status: string; official_source_url: string; source_url: string }>();
      if (!existing) return response({ error: "Content record was not found" }, 404, origin);
      try {
        const registered = new URL(existing.source_url);
        const official = new URL(existing.official_source_url);
        if (registered.protocol !== "https:" || official.protocol !== "https:" ||
            registered.origin !== official.origin || registered.username || registered.password || official.username || official.password) {
          return response({ error: "Publication blocked because the official source URL does not match the reviewed source origin" }, 409, origin);
        }
      } catch { return response({ error: "Publication blocked because a source URL is invalid" }, 409, origin); }
      const auditId = crypto.randomUUID();
      try {
        const results = await env.DB.batch([
          env.DB.prepare(`
            UPDATE content_items
            SET status = 'published',
                first_published_at = COALESCE(first_published_at, CURRENT_TIMESTAMP),
                last_updated_at = CURRENT_TIMESTAMP,
                next_review_at = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND status = 'approved'
              AND title IS NOT NULL AND length(trim(title)) > 0
              AND summary IS NOT NULL AND length(trim(summary)) > 0
              AND article_body IS NOT NULL AND length(trim(article_body)) >= 80
              AND EXISTS (
                SELECT 1 FROM content_review_events r
                WHERE r.content_id = content_items.id AND r.decision = 'approved' AND r.reviewer_id <> ?
              )
              AND EXISTS (
                SELECT 1 FROM source_registry s
                JOIN government_units u ON u.id = content_items.unit_id
                WHERE s.id = content_items.source_id
                  AND s.terms_reviewed_at IS NOT NULL AND s.robots_reviewed_at IS NOT NULL
                  AND u.is_active = 1 AND u.verification_status = 'verified'
              )
          `).bind(nextReview, publishMatch[1], auth.admin.id),
          env.DB.prepare(`
            INSERT INTO audit_events (id, actor_id, action, entity_type, entity_id, metadata_json)
            SELECT ?, ?, 'content.published', 'content_item', ?, ?
            WHERE EXISTS (SELECT 1 FROM content_items c WHERE c.id = ? AND c.status = 'published')
              AND NOT EXISTS (SELECT 1 FROM audit_events a WHERE a.entity_id = ? AND a.action = 'content.published')
          `).bind(auditId, auth.admin.id, publishMatch[1], JSON.stringify({ status: "published", outcome: "independent_review_required" }), publishMatch[1], publishMatch[1])
        ]);
        if ((results[0]?.meta.changes ?? 0) !== 1) {
          return response({ error: "Publication blocked: content must be independently approved, complete, source-verified and approved by a different administrator" }, 409, origin);
        }
        return response({ status: "published", next_review_at: nextReview }, 200, origin);
      } catch {
        return response({ error: "Publication could not be completed" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/content") {
      const auth = await requireAdminPermission(request, env, "content:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const status = url.searchParams.get("status");
        const type = url.searchParams.get("type");
        const rawQuery = url.searchParams.get("q");
        const query = rawQuery?.trim() ?? null;
        const limit = Number(url.searchParams.get("limit") ?? "25");
        const offset = Number(url.searchParams.get("offset") ?? "0");
        const allowedStatuses = ["detected", "extracted", "analyzed", "drafted", "verification", "approved", "published", "rejected", "archived"];
        const allowedTypes = ["scheme", "recruitment", "result", "notice", "news", "service_update", "other"];
        if (status && !allowedStatuses.includes(status)) return response({ error: "Invalid content status filter" }, 400, origin);
        if (type && !allowedTypes.includes(type)) return response({ error: "Invalid content type filter" }, 400, origin);
        if (query !== null && (query.length < 1 || query.length > 120)) return response({ error: "Search query must contain 1 to 120 characters" }, 400, origin);
        if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
          return response({ error: "Invalid pagination values" }, 400, origin);
        }
        const rows = await env.DB.prepare(`
          SELECT c.id, c.content_type, c.title, c.title_hi, c.slug, c.summary, c.summary_hi,
                 c.official_source_url, c.announcement_date, c.article_body, c.details_json, c.first_published_at,
                 c.last_updated_at, c.next_review_at, c.status, c.risk_level,
                 c.created_at, c.updated_at,
                 u.name_en AS department_name_en, u.name_hi AS department_name_hi,
                 u.level, u.state_code,
                 (SELECT COUNT(*) FROM content_revisions r WHERE r.content_id = c.id) AS revision_count
          FROM content_items c
          JOIN government_units u ON u.id = c.unit_id
          WHERE (? IS NULL OR c.status = ?)
            AND (? IS NULL OR c.content_type = ?)
            AND (? IS NULL OR instr(lower(c.title || ' ' || COALESCE(c.title_hi, '') || ' ' || COALESCE(c.summary, '') || ' ' || COALESCE(c.summary_hi, '')), lower(?)) > 0)
          ORDER BY c.updated_at DESC
          LIMIT ? OFFSET ?
        `).bind(status, status, type, type, query, query, limit + 1, offset).all();
        const allItems = rows.results ?? [];
        const items = allItems.slice(0, limit);
        return response({
          items,
          pagination: { limit, offset, returned: items.length, has_more: allItems.length > limit },
          filters: { status: status ?? "ALL", type: type ?? "ALL", query }
        }, 200, origin);
      } catch {
        return response({ error: "Editorial records are unavailable" }, 503, origin);
      }
    }

    const revisionMatch = url.pathname.match(/^\/api\/admin\/content\/([A-Za-z0-9_-]{1,128})\/revisions$/);
    if (revisionMatch) {
      const auth = await requireAdminPermission(request, env, "content:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const contentId = revisionMatch[1];
        const limit = Number(url.searchParams.get("limit") ?? "20");
        const offset = Number(url.searchParams.get("offset") ?? "0");
        if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
          return response({ error: "Invalid pagination values" }, 400, origin);
        }
        const rows = await env.DB.prepare(`
          SELECT r.id, r.revision_number, r.change_summary, r.created_at
          FROM content_revisions r
          JOIN content_items c ON c.id = r.content_id
          WHERE c.id = ?
          ORDER BY r.revision_number DESC
          LIMIT ? OFFSET ?
        `).bind(contentId, limit + 1, offset).all();
        const allRevisions = rows.results ?? [];
        const revisions = allRevisions.slice(0, limit);
        return response({
          revisions,
          pagination: { limit, offset, returned: revisions.length, has_more: allRevisions.length > limit }
        }, 200, origin);
      } catch {
        return response({ error: "Content revision history is unavailable" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/audit") {
      const auth = await requireAdminPermission(request, env, "audit:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const action = url.searchParams.get("action")?.trim() ?? null;
        const entityType = url.searchParams.get("entity_type")?.trim() ?? null;
        const rawLimit = url.searchParams.get("limit") ?? "25";
        const rawOffset = url.searchParams.get("offset") ?? "0";
        const limit = Number(rawLimit);
        const offset = Number(rawOffset);
        if (action !== null && (action.length < 1 || action.length > 80)) return response({ error: "Invalid action filter" }, 400, origin);
        if (entityType !== null && (entityType.length < 1 || entityType.length > 60)) return response({ error: "Invalid entity type filter" }, 400, origin);
        if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
          return response({ error: "Invalid pagination values" }, 400, origin);
        }
        const rows = await env.DB.prepare(`
          SELECT e.id, e.action, e.entity_type, e.entity_id, e.metadata_json, e.created_at,
                 a.email AS actor_email, a.display_name AS actor_display_name
          FROM audit_events e
          LEFT JOIN admin_members a ON a.id = e.actor_id
          WHERE (? IS NULL OR e.action = ?)
            AND (? IS NULL OR e.entity_type = ?)
          ORDER BY e.created_at DESC, e.id DESC
          LIMIT ? OFFSET ?
        `).bind(action, action, entityType, entityType, limit + 1, offset).all();
        const allEvents = rows.results ?? [];
        const events = allEvents.slice(0, limit).map((event: Record<string, unknown>) => ({
          ...event,
          metadata_json: safeAuditMetadata(event.metadata_json)
        }));
        return response({
          events,
          pagination: { limit, offset, returned: events.length, has_more: allEvents.length > limit },
          filters: { action: action ?? "ALL", entity_type: entityType ?? "ALL" }
        }, 200, origin);
      } catch {
        return response({ error: "Audit trail is unavailable" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/notifications") {
      const auth = await requireAdminPermission(request, env, "alerts:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const [counts, rows] = await Promise.all([
          env.DB.prepare("SELECT channel, status, COUNT(*) AS total FROM notification_jobs GROUP BY channel, status ORDER BY channel, status").all(),
          env.DB.prepare(`
            SELECT j.id, j.channel, j.template_category, j.status, j.attempts,
                   j.last_error_code, j.scheduled_at, j.sent_at, j.created_at,
                   c.title AS content_title, s.status AS subscriber_status
            FROM notification_jobs j
            JOIN content_items c ON c.id = j.content_id
            JOIN alert_subscribers s ON s.id = j.subscriber_id
            ORDER BY j.created_at DESC, j.id DESC
            LIMIT 50
          `).all()
        ]);
        return response({ counts: counts.results ?? [], jobs: rows.results ?? [], delivery_state: "queue_only", sending_enabled: false }, 200, origin);
      } catch {
        return response({ error: "Notification queue is unavailable" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/summary") {
      const auth = await requireAdminPermission(request, env, "dashboard:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const [units, posts, sources] = await Promise.all([
          env.DB.prepare("SELECT level, state_code, COUNT(*) AS total FROM government_units WHERE is_active = 1 AND verification_status = 'verified' GROUP BY level, state_code").all(),
          env.DB.prepare("SELECT status, COUNT(*) AS total FROM content_items GROUP BY status").all(),
          env.DB.prepare("SELECT health_status, COUNT(*) AS total FROM source_registry WHERE enabled = 1 GROUP BY health_status").all()
        ]);
        return response({ status: "connected", departments: units.results, posts: posts.results, sources: sources.results }, 200, origin);
      } catch {
        return response({ error: "Admin metrics are unavailable" }, 503, origin);
      }
    }

    if (url.pathname === "/api/v1/summary") {
      try {
        const [units, posts, sources] = await Promise.all([
          env.DB.prepare("SELECT level, state_code, COUNT(*) AS total FROM government_units WHERE is_active = 1 AND verification_status = 'verified' GROUP BY level, state_code").all(),
          env.DB.prepare("SELECT 'published' AS status, COUNT(*) AS total FROM content_items WHERE status = 'published'").all(),
          env.DB.prepare("SELECT health_status, COUNT(*) AS total FROM source_registry WHERE enabled = 1 GROUP BY health_status").all()
        ]);
        return response({ status: "connected", departments: units.results, posts: posts.results, sources: sources.results }, 200, origin);
      } catch {
        return response({ status: "database_not_configured", message: "Apply the D1 migration before using live metrics." }, 503, origin);
      }
    }

    const contentDetailMatch = url.pathname.match(/^\/api\/v1\/content\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
    if (contentDetailMatch) {
      try {
        const slug = contentDetailMatch[1];
        const item = await env.DB.prepare(`
          SELECT c.id, c.content_type, c.title, c.title_hi, c.slug, c.summary, c.summary_hi,
                 c.article_body, c.details_json, c.official_source_url, c.announcement_date,
                 c.first_published_at, c.last_updated_at, c.next_review_at,
                 u.name_en AS department_name_en, u.name_hi AS department_name_hi,
                 u.level, u.state_code,
                 (SELECT COUNT(*) FROM content_revisions r WHERE r.content_id = c.id) AS revision_count
          FROM content_items c
          JOIN government_units u ON u.id = c.unit_id
          WHERE c.slug = ? AND c.status = 'published' AND u.is_active = 1
          LIMIT 1
        `).bind(slug).first();
        if (!item) return response({ error: "Published content not found" }, 404, origin);
        return response({ item }, 200, origin);
      } catch {
        return response({ error: "Published content is not available yet" }, 503, origin);
      }
    }

    if (url.pathname === "/api/v1/content") {
      try {
        const type = url.searchParams.get("type");
        const region = url.searchParams.get("region");
        const rawQuery = url.searchParams.get("q");
        const query = rawQuery?.trim() ?? null;
        const rawLimit = url.searchParams.get("limit") ?? "20";
        const rawOffset = url.searchParams.get("offset") ?? "0";
        const limit = Number(rawLimit);
        const offset = Number(rawOffset);
        const allowedTypes = ["scheme", "recruitment", "result", "notice", "news", "service_update", "other"];
        if (type && !allowedTypes.includes(type)) {
          return response({ error: "Invalid content type filter" }, 400, origin);
        }
        if (region && !["CENTRAL", "MP", "UP"].includes(region)) {
          return response({ error: "Invalid region filter" }, 400, origin);
        }
        if (query !== null && (query.length < 1 || query.length > 120)) {
          return response({ error: "Search query must contain 1 to 120 characters" }, 400, origin);
        }
        if (!Number.isInteger(limit) || limit < 1 || limit > 50 ||
            !Number.isInteger(offset) || offset < 0 || offset > 10000) {
          return response({ error: "Invalid pagination values" }, 400, origin);
        }
        const regionClause = region === "CENTRAL"
          ? "u.level = 'central'"
          : region
            ? "u.state_code = ?"
            : "1 = 1";
        const sql = `
          SELECT c.id, c.content_type, c.title, c.title_hi, c.slug, c.summary, c.summary_hi,
                 c.official_source_url, c.announcement_date,
                 c.first_published_at, c.last_updated_at,
                 u.name_en AS department_name_en, u.name_hi AS department_name_hi,
                 u.level, u.state_code
          FROM content_items c
          JOIN government_units u ON u.id = c.unit_id
          WHERE c.status = 'published'
            AND u.is_active = 1
            AND (${regionClause})
            AND (? IS NULL OR c.content_type = ?)
            AND (? IS NULL OR instr(lower(c.title || ' ' || COALESCE(c.title_hi, '') || ' ' || COALESCE(c.summary, '') || ' ' || COALESCE(c.summary_hi, '')), lower(?)) > 0)
          ORDER BY COALESCE(c.first_published_at, c.created_at) DESC
          LIMIT ? OFFSET ?
        `;
        const filters = [type, type, query, query, limit, offset];
        const statement = region === "CENTRAL"
          ? env.DB.prepare(sql).bind(...filters)
          : env.DB.prepare(sql).bind(...(region ? [region, ...filters] : filters));
        const rows = await statement.all();
        return response({
          items: rows.results,
          pagination: { limit, offset, returned: rows.results.length },
          filters: { region: region ?? "ALL", type: type ?? "ALL", query }
        }, 200, origin);
      } catch {
        return response({ error: "Published content is not available yet" }, 503, origin);
      }
    }

    if (url.pathname === "/api/v1/departments") {
      try {
        const level = url.searchParams.get("level");
        const state = url.searchParams.get("state");
        if (level && !["central", "state"].includes(level)) {
          return response({ error: "Invalid level filter" }, 400, origin);
        }
        if (state && !["MP", "UP"].includes(state)) {
          return response({ error: "Invalid state filter" }, 400, origin);
        }
        const rows = await env.DB.prepare(
          "SELECT id, level, state_code, unit_type, name_en, name_hi, parent_id, official_url, verification_status FROM government_units WHERE is_active = 1 AND verification_status = 'verified' AND (? IS NULL OR level = ?) AND (? IS NULL OR state_code = ?) ORDER BY level, state_code, name_en LIMIT 500"
        ).bind(level, level, state, state).all();
        return response({ departments: rows.results }, 200, origin);
      } catch {
        return response({ error: "Department registry is not initialized" }, 503, origin);
      }
    }

    return response({ error: "Not found" }, 404, origin);
  },

  async scheduled(_event: ScheduledController, _env: Env, _ctx: ExecutionContext): Promise<void> {
    // Scanner activation is intentionally blocked until approved source records,
    // terms/robots review, per-host limits and SSRF-safe fetching are implemented.
  }
} satisfies ExportedHandler<Env>;
