import { createRemoteJWKSet, jwtVerify } from "jose";
import { hasPermission, isAdminRole, type Permission } from "./authz";

export interface AdminAuthEnv {
  DB: D1Database;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
}

export interface ActiveAdmin {
  id: string;
  access_subject: string;
  email: string;
  display_name: string | null;
  role: string;
  status: string;
}

type AuthResult =
  | { ok: true; admin: ActiveAdmin }
  | { ok: false; status: 401 | 403 | 503; error: string };

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function accessIssuer(teamDomain: string): string | null {
  const hostname = teamDomain.trim().toLowerCase().replace(/^https:\/\//, "").replace(/\/$/, "");
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(hostname)) return null;
  return `https://${hostname}`;
}

export async function authenticateAdmin(request: Request, env: AdminAuthEnv): Promise<AuthResult> {
  if (!env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD) {
    return { ok: false, status: 503, error: "Admin identity provider is not configured" };
  }
  const issuer = accessIssuer(env.CF_ACCESS_TEAM_DOMAIN);
  if (!issuer) return { ok: false, status: 503, error: "Admin identity provider configuration is invalid" };

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return { ok: false, status: 401, error: "Authentication required" };
  if (token.length > 8192) return { ok: false, status: 401, error: "Access identity token is invalid" };

  let payload: import("jose").JWTPayload;
  try {
    let jwks = jwksCache.get(issuer);
    if (!jwks) {
      jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
      jwksCache.set(issuer, jwks);
    }
    const verified = await jwtVerify(token, jwks, {
      issuer,
      audience: env.CF_ACCESS_AUD,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"]
    });
    payload = verified.payload;
  } catch {
    return { ok: false, status: 401, error: "Access identity could not be verified" };
  }

  if (typeof payload.sub !== "string" || payload.sub.length < 1 || payload.sub.length > 256 ||
      typeof payload.email !== "string" || payload.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    return { ok: false, status: 401, error: "Required identity claims are invalid" };
  }

  let admin: ActiveAdmin | null;
  try {
    admin = await env.DB.prepare(
      "SELECT id, access_subject, email, display_name, role, status FROM admin_members WHERE access_subject = ? LIMIT 1"
    ).bind(payload.sub).first<ActiveAdmin>();
  } catch {
    return { ok: false, status: 503, error: "Administrator registry is unavailable" };
  }
  if (!admin || admin.status !== "active" || admin.email.toLowerCase() !== payload.email.toLowerCase() || !isAdminRole(admin.role)) {
    return { ok: false, status: 403, error: "This identity is not an active BASARI administrator" };
  }
  return { ok: true, admin };
}

export async function requireAdminPermission(
  request: Request,
  env: AdminAuthEnv,
  permission: Permission
): Promise<{ ok: true; admin: ActiveAdmin } | { ok: false; status: 401 | 403 | 503; error: string }> {
  const result = await authenticateAdmin(request, env);
  if (!result.ok) return result;
  if (!hasPermission(result.admin.role as Parameters<typeof hasPermission>[0], permission)) {
    return { ok: false, status: 403, error: "Insufficient permission" };
  }
  return result;
}
