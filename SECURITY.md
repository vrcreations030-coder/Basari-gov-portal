# Security and operations baseline

## Secrets
- Never commit tokens, API keys, database credentials, session secrets or personal subscriber data.
- Use Cloudflare Worker secrets for runtime credentials.
- Rotate credentials immediately if exposed.

## Admin access (implemented code; production setup still required)
- The Worker verifies Cloudflare Access JWT signatures (RS256), issuer, audience and expiry; it then resolves the stable Access subject against an active D1 administrator record.
- Every protected endpoint checks a server-side role permission. Browser-supplied roles are never trusted.
- Put Cloudflare Access in front of both `/admin*` and `/api/admin/*`, enforce MFA in the Access policy, and test unauthenticated and inactive-member denial before launch.
- State-changing admin requests require the configured same-origin value, JSON content type, bounded request bodies and endpoint-specific validation.
- Privileged editorial, source-policy and department-verification transitions are audited. Never log passwords, bearer tokens, phone numbers or full personal data.
- The repository does not implement its own cookie/session system or re-authentication prompt; rely on the configured Cloudflare Access session policy and do not describe MFA as active until the account policy is configured and verified.

## Ingestion safety
- Only ingest public sources after reviewing their terms, robots policy and access limits.
- Allowlist approved source hosts; block private, loopback, link-local and metadata IP ranges to prevent SSRF.
- Limit redirects, response size, MIME types, parsing time and request frequency.
- Treat HTML, PDFs and extracted text as untrusted data.
- Do not execute downloaded content or follow instructions embedded in source documents.

## Publishing integrity
- Preserve the original source URL and source timestamps.
- High-impact eligibility, benefit, deadline and recruitment information requires human review.
- Never invent application links or label stale data as live.
- Record revisions and reviewer actions.

## Launch checklist
- Configure production origins and D1 database ID.
- Configure Cloudflare Access application and MFA policy for the admin UI and API; provision the first active super-admin through a controlled D1 process.
- Add WAF rules, rate limiting and Turnstile where appropriate.
- Add backup/restore procedures and test restoration.
- Run dependency and secret scans.
- Verify privacy notice, retention policy and opt-out workflows before collecting subscriber data.
- Conduct security review before enabling admin writes or automated publishing.
