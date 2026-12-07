# Public API contract

Base path: `/api/v1`

All responses are JSON. The Worker currently exposes read-only GET endpoints; it does not accept public writes.

## GET /summary

Returns public-safe aggregate counts for verified active government units, published content only, and enabled-source health only. Internal draft and review workflow counts are available only through the protected admin summary endpoint. Requires the D1 schema to be applied. Returns HTTP 503 with `database_not_configured` when D1 is not ready.

## GET /departments

Optional query parameters:
- `level`: `central` or `state`
- `state`: `MP` or `UP`

Returns active, individually verified directory records only. Unverified/pending records are not exposed publicly. The API does not invent missing department records; an empty array is a valid result before the official registry import.

## GET /content

Returns **published items only**. Draft, detected, rejected, archived, and approval-pending records are never exposed by this endpoint.

Optional query parameters:
- `region`: `CENTRAL`, `MP`, or `UP`
- `type`: `scheme`, `recruitment`, `result`, `notice`, `news`, `service_update`, or `other`
- `q`: optional case-insensitive search across published item titles and summaries; 1–120 characters
- `limit`: integer from 1 to 50; defaults to 20
- `offset`: integer from 0 to 10000; defaults to 0

The response includes publication/update dates, department names, and the official source URL. The official source URL is a reference for readers; the portal must not imply that the portal itself is a government application service.

Example:
```http
GET /api/v1/content?region=MP&type=scheme&q=scholarship&limit=20&offset=0
```

## GET /content/:slug

Returns one published record by its URL slug, including its official source, announcement/publication/update/review dates, department, and revision count. Draft and unpublished records return HTTP 404.

Example:
```http
GET /api/v1/content/pm-kisan
```

## Protected admin endpoints

The following endpoints require a valid Cloudflare Access JWT, an active matching `admin_members` row, and the `dashboard:read` permission:
- `GET /api/admin/me`: returns the authenticated administrator's own profile and server-resolved role.
- `GET /api/admin/summary`: returns D1-backed department, content-status and source-health metrics.

The Worker validates the JWT signature (RS256), issuer, audience and expiry against the Cloudflare Access signing keys. It resolves the stable Access subject and matching email against D1. Browser-supplied roles are never trusted. Configure Cloudflare Access in front of both `/admin*` and `/api/admin/*`; the Worker-side JWT check remains mandatory.

## Security and data integrity

- Origin checks are not authentication. Admin APIs must use verified Cloudflare Access JWTs and active D1 membership before any privileged action.
- Do not add write endpoints until authentication, RBAC, CSRF/origin strategy, validation, audit logging, and abuse controls are implemented.
- Only records with `status = 'published'` are eligible for public content output.
- Never treat an empty registry as proof that no government department or scheme exists.
- Do not publish a source URL or factual claim until its official source and current status have been verified.
