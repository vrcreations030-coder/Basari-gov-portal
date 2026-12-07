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

## Current build status

- Frontend admin foundation and Worker API skeleton are committed.
- D1 migrations cover government organizations, sources, content, revisions, audit, alert subscribers, notification jobs, admin membership and source-check controls.
- Official IGOD directory references are recorded as discovery-only. They do not authorize automated crawling; each source needs an individual policy and ownership review.
- Admin role/permission matrix is defined. Cloudflare Access JWT verification and membership-enforced admin routes are not yet implemented.
- Source scanning, public content pages, live weather/air-quality/metals data, messaging provider integrations and production deployment are not yet active.
- GitHub Actions checks are being expanded to typecheck both the frontend and Worker.
