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
