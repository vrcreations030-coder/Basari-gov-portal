# Admin access control plan

## Authentication boundary

The admin console must not accept a username, email, role or identity asserted by browser JavaScript as proof of identity.

Initial deployment target: Cloudflare Access in front of the admin hostname, with MFA enforced by the identity provider. The Worker must validate the Cloudflare Access JWT signature, issuer, audience and expiry using the published Access signing keys before trusting any identity claim. An Access-protected hostname alone is not a substitute for Worker-side verification when the Worker can be reached through another route.

After token verification:
1. Resolve the stable Access subject in `admin_members.access_subject`.
2. Require `status = 'active'`.
3. Load the role from D1; never take a role from the JWT or request body as the authorization source.
4. Check the permission matrix in `worker/src/authz.ts`.
5. Record sensitive actions in `audit_events` with actor, action, entity and safe metadata.

## Least-privilege roles

| Role | Intended access |
| --- | --- |
| Super Admin | Full access, department/source onboarding, verification, member management and security configuration |
| Editor | Draft, review and publish content; read sources and alerts |
| Researcher | Read departments/sources and prepare drafts |
| Reviewer | Review content; cannot publish or manage members |
| Social Manager | Manage social queue and read approved content/alert summaries |
| Ads Manager | Manage advertising placements and campaigns only |

The permission map is enforced server-side. New write permissions or role changes must be reviewed before implementation.

## Operational safeguards

- Require MFA for all administrators; no shared admin accounts.
- Invite admins by stable identity subject; suspend access immediately when a person leaves.
- Keep secrets in Cloudflare Worker secrets, never in Git or frontend bundles.
- Apply per-route authorization and request validation on the server.
- Treat URLs read from D1/API records as untrusted. The frontend `safeExternalUrl` helper permits only HTTP(S), rejects embedded credentials and oversized values, and is used before rendering official-source links. This is defense-in-depth; ingestion must still validate destination hosts and redirects.
- Use CSRF protection if cookie-based sessions are ever introduced; prefer the Access identity boundary for the first deployment.
- Restrict CORS to the exact production frontend origin, but do not treat CORS as authentication.
- Log administrative changes without storing OTPs, access tokens, full phone numbers or sensitive personal data. Audit metadata must be allowlisted, size-limited, and must never contain secrets or raw personal data. The audit API returns only approved scalar fields (`status`, `from_status`, `to_status`, `content_type`, `risk_level`, `reason_code`, `source_name`, `fields_changed`, `outcome`, `revision_number`, `count`); unknown keys, malformed JSON and oversized metadata are omitted. Do not expose IP hashes to the browser.
- Back up D1 and test restore procedures.
Current write APIs are deliberately limited: source-gated draft creation and revision-checked editing; super-admin-only pending department and disabled source-candidate creation; human-attested department verification and source terms/robots policy review; independent editorial approval/rejection; and guarded publication. Every write uses same-origin JSON requests, bounded streaming bodies, allowlisted fields, server-side role permissions and audit records. Drafts start high-risk. Reviewers must differ from draft creators; publishers must differ from approving reviewers. New write APIs require separate validation, audit logging and abuse controls.

## Current implementation status

- Role and permission definitions: implemented in `worker/src/authz.ts`.
- Admin member registry: schema added in migration `0002_admin_and_source_controls.sql`.
- Access JWT verification: implemented in `worker/src/admin-auth.ts` using JOSE, RS256, issuer, audience and the Cloudflare Access JWKS endpoint. Token size and identity-claim lengths/formats are bounded before membership lookup.
- Active membership enforcement: implemented; the Access subject, email, active status and D1 role are checked server-side.
- Read-only admin identity and metrics endpoints: `GET /api/admin/me` and `GET /api/admin/summary` require `dashboard:read`.
- Read-only source registry endpoint: `GET /api/admin/sources` requires `sources:read`.
- Read-only department registry endpoint: `GET /api/admin/departments` requires `departments:read`.
- Editorial register endpoint: `GET /api/admin/content` requires `content:read`, validates status/type/search/pagination filters, and returns draft/review/published metadata. `POST /api/admin/content` creates a draft only after reviewed-source and department verification.
- Read-only content revision endpoint: `GET /api/admin/content/:id/revisions` requires `content:read`, validates the record identifier and pagination, and returns revision number, change summary and timestamp only; internal snapshot storage keys are not exposed.
- Audit endpoint: `GET /api/admin/audit` requires `audit:read` (currently super-admin only), validates exact action/entity filters and pagination, and excludes IP hashes from its response. Draft creation, editing, source policy review, department verification, editorial review and publishing write audited events.
- Notification queue endpoint: `GET /api/admin/notifications` requires `alerts:read`, returns aggregate counts and the latest 50 jobs without phone numbers or provider message identifiers. It is read-only; outbound delivery remains disabled.
- Security & System screen consumes the audit endpoint. It shows an honest empty state when no events exist; no sample activity is fabricated.
- Admin Content Command screen consumes the protected endpoints, supports status/type/search filters, offers a draft composer only when reviewed sources are available, and links to public articles only when the record is published. It loads revision history on demand and displays only recorded summaries and timestamps. Editing is limited to unpublished drafted records through a revision-checked endpoint. Independent review, approval and guarded publishing are available through separate permission-checked endpoints. Archiving remains disabled.
- The Department Control screen supports super-admin-only department candidates (pending by default) and evidence-backed verification using HTTPS `.gov.in` / `.nic.in` directory pages. Verification evidence and notes are stored immutably and audited. Source candidates can then be added only against active verified departments and their exact official hostname; sources remain disabled through policy review.
- Admin frontend: fails closed until `/api/admin/me` confirms an active administrator.
- Owner setup still required: set `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` as Worker variables, create the Cloudflare Access application, enforce MFA, and add the owner's Access subject/email as an active `super_admin` record.
- Draft creation and revision-checked draft editing endpoints are enabled. The edit endpoint only accepts `drafted` records, revalidates the reviewed source, checks the expected revision number, stores the prior field snapshot, and records the new revision and audit event atomically. A super-admin can add disabled source candidates and record a human-attested terms/robots policy review. Policy review stores the policy URLs, two explicit decisions, reviewer identity and notes; the protected source register displays the latest decision and evidence. It never enables the source or starts a fetch. A policy-reviewed but disabled source can be used for manual draft creation. Independent review is recorded in `content_review_events`; the reviewer must differ from the original draft creator. Approval or rejection is an immutable decision with an audit event. Publishing requires a separate `content:publish` administrator, a different identity from the reviewer, an approved record, a complete plain-text article body, a still-enabled reviewed source, an exact HTTPS source-origin match, and a future next-review date. Source enabling, automated scanning, archiving and member-management write endpoints do not exist.
