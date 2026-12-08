# BASARI Government Information Portal

An independent public-information platform for verified Central Government, Madhya Pradesh and Uttar Pradesh schemes, announcements, recruitment updates and citizen-service links.

> This is an independent information service, not a government website. Government names and marks belong to their respective owners.

## Technology direction

- React + TypeScript + Vite frontend
- Cloudflare Workers API
- Cloudflare D1 for structured records
- R2 for source documents and media
- Queues + Cron for controlled ingestion and retry workflows
- Optional external AI providers only after explicit owner approval

## Development

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

## Security baseline

- Never commit API keys, tokens, passwords, private phone numbers or production credentials.
- Keep secrets in Cloudflare Worker secrets, never in browser code.
- Validate and normalize all untrusted input on the server.
- Apply least-privilege roles, rate limits, audit logs and secure session handling.
- Treat scraped pages and uploaded documents as untrusted input.
- Require source verification and editorial approval for high-impact public information.
- Do not publish unverified eligibility, benefits, deadlines or application links.

## Editorial integrity

Every published item must retain its official source URL, source title, announcement date (when available), first-published time, last-reviewed time and revision history. Unverified items stay in the review queue.

## Brand and publisher

BASARI  
Village Post Basari, District Chhatarpur, Madhya Pradesh 471105, India

The publisher is independent and does not represent any government department.

## Cloudflare Pages frontend setup (owner action required)

1. In Cloudflare, open **Workers & Pages → Create → Pages → Connect to Git** and select this repository.
2. Set production branch to `main`.
3. Set build command to `npm run build` and output directory to `dist`.
4. Use Node.js 22 or newer in the build environment.
5. Deploy the Pages frontend first. Add the production domain to `ALLOWED_ORIGIN` only after the domain is assigned.
6. The frontend currently expects the API at the same origin under `/api/*`. Configure a Cloudflare Worker route for that path, or update the frontend API base when a separate API hostname is chosen.
7. Add a production sitemap only after the final domain is confirmed. Do not submit a guessed domain to search engines.

The public site can be deployed separately from the API, but live records, search and admin metrics require the Worker and D1 setup below. Keep `/admin` behind Cloudflare Access before sharing the admin URL.

## Cloudflare D1 setup (owner action required)

The D1 database is not provisioned yet. Do not deploy the API until the database is created and the placeholder ID in `worker/wrangler.toml` is replaced.

From the `worker/` directory after installing the Worker dependencies:

```bash
npx wrangler d1 create basari-gov-portal
```

Copy the returned database ID into `worker/wrangler.toml`, then apply migrations:

```bash
npx wrangler d1 migrations apply basari-gov-portal --remote
```

For a local development database, use:

```bash
npx wrangler d1 migrations apply basari-gov-portal --local
```

Never paste Cloudflare API tokens or other secrets into chat or commit them to this repository.

## Current implementation status

- Frontend: responsive Hindi/English public portal, persistent region selection, published-only lists and search, distinct scheme/recruitment/result/news article guidance layouts, verified-update strip, bilingual helpline and government-app directories, citizen-service links, department views and mobile navigation.
- Worker API: health, public summary, verified department list, published-only content list/search/detail, and protected admin identity/summary/source/department/content/audit endpoints plus source onboarding, manual policy attestation, draft creation/editing, independent review and guarded publishing.
- Admin security: Cloudflare Access JWT signature, issuer, audience and expiry verification; active D1 membership and role permission checks. The Access application, MFA policy, production variables and owner membership row still require account setup and live verification.
- Database: D1 migrations cover government units, source registry, content, revisions, audit events, alert subscribers/preferences/jobs, admin membership, source-host controls and bilingual structured article fields (`title_hi`, `summary_hi`, plain-text body and validated JSON details). See `docs/article-content-schema.md` for the editorial data contract.
- Source discovery: IGOD references are recorded as discovery-only. No directory entry is automatically treated as permission to crawl; each source needs individual verification and terms/robots review.
- Scanner: deliberately disabled. Human policy review is recorded, but no automated outbound fetch runs until hostname allowlists, DNS/private-IP rejection, redirect revalidation, per-host limits, response limits and SSRF-safe fetching are implemented and tested.
- Editorial workflow: the public API exposes only records with `published` status. Article pages show available publication/review metadata and type-specific verification checklists; they do not invent missing eligibility, benefit, vacancy or result details. There are no fabricated posts or placeholder activity metrics. Drafts are source-gated; review and publication require separate administrator identities and explicit permissions.
- NVIDIA Nemotron 3 Ultra editorial-assist backend is implemented as a protected, source-grounded, unsaved draft suggestion endpoint. It requires a reviewed source, verified department, active admin with `content:draft`, and an owner-configured Worker secret. The protected AI Research Lab form is implemented; owner secret configuration and a live provider test are still pending. WhatsApp/Telegram delivery, social publishing, live weather/AQI, gold/silver feeds and advertising accounts remain inactive.
- SEO: route metadata, robots policy, security headers and SPA fallback are present. Fourteen stable public routes are prerendered at build time when `SITE_URL` is set. Dynamic article pages remain API-dependent and are not individually prerendered. Production sitemaps require the real domain and Worker/D1 configuration.
- Deployment: no production Pages project, Worker, D1 database or custom domain has been confirmed. See the launch checklist for the account-side steps.



## Editorial governance and source onboarding

The protected Admin Command Center supports source-gated unpublished drafts, revision-checked draft editing, immutable review decisions and guarded publishing. A reviewer must differ from the draft creator; the publisher must differ from the approving reviewer. Publication requires a complete article body, a still-verified official source, and a future next-review date. Every transition is audited.

New official source candidates remain disabled. A super-admin may record a human-attested terms and `robots.txt` review, including evidence URLs, decision checkboxes and notes. Policy-reviewed sources may be used for manual drafting, but the source scanner and scheduled fetching remain intentionally disabled until safe outbound networking, SSRF protections, redirect checks, per-host limits and parser controls are implemented and tested. No government content is fabricated or auto-published.


Department onboarding is super-admin-only. New units remain pending until a human verifies the official organization and its HTTPS government-domain evidence page on .gov.in or .nic.in. Evidence URLs and notes are retained in an immutable verification record so unreviewed department names and websites are never treated as verified sources.


The Admin broadcast module includes a protected, read-only notification queue monitor. It deliberately does not send messages: WhatsApp/Telegram provider credentials, explicit opt-in, OTP verification, STOP handling and webhook verification must be configured and tested before outbound delivery is enabled.


## Project status

See [Current build status and production activation gates](docs/current-build-status.md) for what is implemented, what remains intentionally disabled, and the exact Cloudflare launch dependencies.


## NVIDIA Nemotron editorial assist (backend implemented; owner activation pending)

The Worker supports `POST /api/admin/ai/assist` using NVIDIA's OpenAI-compatible chat-completions endpoint and model `nvidia/nemotron-3-ultra-550b-a55b`. It accepts administrator-supplied source text only; it does not fetch arbitrary URLs. Requests require a policy-reviewed source, a verified active department, same-origin access and the `content:draft` permission. A per-admin limit of five successful requests per hour is enforced. The model output is returned as an unsaved suggestion; it is never written to D1 or published automatically. Human fact-checking and the existing independent editorial approval process remain mandatory.

After Worker deployment and provider account/billing review, configure the credential from the `worker/` directory using:

```bash
npx wrangler secret put NVIDIA_API_KEY
```

Optionally set `NVIDIA_MODEL` as a Worker variable to override the default model. Never put the key in source code, frontend variables, GitHub commits or chat. Provider usage may incur charges or be subject to rate limits; check the NVIDIA account's current terms and usage dashboard before enabling.
