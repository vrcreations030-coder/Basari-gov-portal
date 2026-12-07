# Security and operations baseline

## Secrets
- Never commit tokens, API keys, database credentials, session secrets or personal subscriber data.
- Use Cloudflare Worker secrets for runtime credentials.
- Rotate credentials immediately if exposed.

## Admin access (required before launch)
- Implement server-side authentication and MFA.
- Enforce role-based access control on every privileged API route.
- Use secure, HttpOnly, SameSite cookies; rotate sessions and protect state-changing requests against CSRF.
- Require re-authentication for sensitive actions.
- Log privileged actions without storing passwords, tokens or full personal data.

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
- Add WAF rules, rate limiting and Turnstile where appropriate.
- Add backup/restore procedures and test restoration.
- Run dependency and secret scans.
- Verify privacy notice, retention policy and opt-out workflows before collecting subscriber data.
- Conduct security review before enabling admin writes or automated publishing.
