import { requireAdminPermission } from "./admin-auth";
export interface Env {
  DB: D1Database;
  ENVIRONMENT: string;
  ALLOWED_ORIGIN: string;
  PUBLIC_SITE_URL?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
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
      headers.set("access-control-allow-methods", "GET, OPTIONS");
      headers.set("access-control-allow-headers", "Content-Type");
      headers.set("access-control-max-age", "600");
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "GET") {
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

    if (url.pathname === "/api/admin/sources") {
      const auth = await requireAdminPermission(request, env, "sources:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const rows = await env.DB.prepare(`
          SELECT s.id, s.source_name, s.source_type, s.source_url, s.scan_interval_minutes,
                 s.last_checked_at, s.next_check_at, s.last_success_at, s.last_http_status,
                 s.health_status, s.enabled, s.terms_reviewed_at, s.robots_reviewed_at,
                 u.name_en AS department_name, u.level, u.state_code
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

    if (url.pathname === "/api/admin/departments") {
      const auth = await requireAdminPermission(request, env, "departments:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const rows = await env.DB.prepare(`
          SELECT id, level, state_code, unit_type, name_en, name_hi, official_url,
                 verification_status, is_active
          FROM government_units
          ORDER BY level, state_code, unit_type, name_en
          LIMIT 500
        `).all();
        return response({ departments: rows.results, total: rows.results.length }, 200, origin);
      } catch {
        return response({ error: "Department registry is unavailable" }, 503, origin);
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
                 c.official_source_url, c.announcement_date, c.first_published_at,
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

    if (url.pathname === "/api/admin/summary") {
      const auth = await requireAdminPermission(request, env, "dashboard:read");
      if (!auth.ok) return response({ error: auth.error }, auth.status, origin);
      try {
        const [units, posts, sources] = await Promise.all([
          env.DB.prepare("SELECT level, state_code, COUNT(*) AS total FROM government_units WHERE is_active = 1 GROUP BY level, state_code").all(),
          env.DB.prepare("SELECT status, COUNT(*) AS total FROM content_items GROUP BY status").all(),
          env.DB.prepare("SELECT health_status, COUNT(*) AS total FROM source_registry GROUP BY health_status").all()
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
