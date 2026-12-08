# Public API contract

Base path: `/api/v1`

Public `/api/v1` endpoints are read-only. Protected `/api/admin` endpoints include limited, authenticated workflow writes; no public visitor write endpoint is exposed.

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

Every admin endpoint requires a valid Cloudflare Access JWT, an active matching `admin_members` row and the endpoint's server-enforced permission. Browser-supplied roles are never trusted.

Read endpoints include:
- `GET /api/admin/me` — authenticated administrator profile and server-resolved role (`dashboard:read`).
- `GET /api/admin/summary` — D1-backed department, content-status and source-health metrics (`dashboard:read`).
- `GET /api/admin/departments` — department registry and verification evidence (`departments:read`).
- `GET /api/admin/sources` — source registry and latest policy evidence (`sources:read`).
- `GET /api/admin/content` and content revision-history routes — protected editorial records (`content:read`).
- `GET /api/admin/audit` — filtered audit trail (`audit:read`).
- `GET /api/admin/notifications` — privacy-filtered delivery queue monitor (`alerts:read`).

Limited write endpoints are protected and same-origin:
- `POST /api/admin/departments` creates a pending department candidate; it does not verify it (`departments:manage`).
- `POST /api/admin/departments/:id/verify` records human verification evidence (`departments:manage`).
- `POST /api/admin/sources` creates a disabled source candidate (`sources:manage`).
- `POST /api/admin/sources/:id/policy-review` records a human terms/robots attestation. It does not fetch those pages, enable the source or start scanning (`sources:manage`).
- `POST /api/admin/content` creates an unpublished source-gated draft (`content:draft`).
- `PUT /api/admin/content/:id` edits a draft with revision checking (`content:draft`).
- `POST /api/admin/content/:id/review` records an immutable approve/reject decision; reviewer must differ from creator (`content:review`).
- `POST /api/admin/content/:id/publish` publishes only after approval and guarded checks; publisher must differ from reviewer (`content:publish`).

There are no public write routes, no source-enable route, no source scanner activation route, no subscriber-management/OTP endpoint, and no outbound notification send endpoint. Writes require JSON, bounded request bodies and same-origin checks. These controls do not replace Cloudflare Access edge protection.

The Worker validates the JWT signature (RS256), issuer, audience and expiry against Cloudflare Access signing keys. It resolves the stable Access subject and matching email against D1. Configure Cloudflare Access in front of both `/admin*` and `/api/admin/*`; the Worker-side JWT check remains mandatory. Production Access/MFA setup is still an owner-side launch gate.

## Security and data integrity

- Origin checks are not authentication. Admin APIs must use verified Cloudflare Access JWTs and active D1 membership before any privileged action.
- Any future write endpoint must use the same Access JWT, active-membership, permission, same-origin, bounded-input, validation and audit controls; public visitor writes remain disabled.
- Only records with `status = 'published'` are eligible for public content output.
- Never treat an empty registry as proof that no government department or scheme exists.
- Do not publish a source URL or factual claim until its official source and current status have been verified.
