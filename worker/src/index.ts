export interface Env {
  DB: D1Database;
  ENVIRONMENT: string;
  ALLOWED_ORIGIN: string;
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

    if (url.pathname === "/api/health") {
      return response({
        ok: true,
        service: "basari-gov-portal-api",
        environment: env.ENVIRONMENT,
        timestamp: new Date().toISOString()
      }, 200, origin);
    }

    if (url.pathname === "/api/v1/summary") {
      return response({
        status: "foundation",
        message: "Government source registry is being prepared.",
        liveDataEnabled: false
      }, 200, origin);
    }

    return response({ error: "Not found" }, 404, origin);
  },

  async scheduled(_event: ScheduledController, _env: Env, _ctx: ExecutionContext): Promise<void> {
    // Source scanning will be enabled only after official source records,
    // per-source schedules, robots/terms review and retry limits are configured.
  }
} satisfies ExportedHandler<Env>;