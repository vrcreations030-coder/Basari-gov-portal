# Production launch checklist

This checklist separates code that is committed from services that require the owner's Cloudflare account and a confirmed domain.

## 1. Deploy the public frontend

- [ ] Open Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
- [ ] Select `vrcreations030-coder/Basari-gov-portal`, branch `main`.
- [ ] Framework preset: Vite (or None).
- [ ] Build command: `npm run build`.
- [ ] Build output directory: `dist`.
- [ ] Build environment: Node.js 22 or newer.
- [ ] Deploy and note the assigned `*.pages.dev` hostname.
- [ ] Do not publish the admin URL until Cloudflare Access protection is enabled.

## 2. Provision D1

From the repository's `worker/` directory:

```bash
npx wrangler d1 create basari-gov-portal
```

- [ ] Copy the returned database ID into `worker/wrangler.toml`.
- [ ] Apply migrations: `npx wrangler d1 migrations apply basari-gov-portal --remote`.
- [ ] Verify tables exist before deploying the API.

## 3. Deploy the API

- [ ] Set `ALLOWED_ORIGIN` to the exact production Pages/custom-domain origin (scheme + hostname, no trailing slash).
- [ ] Set `ENVIRONMENT=production`.
- [ ] Deploy from `worker/` using `npx wrangler deploy`.
- [ ] Confirm `GET /api/health`, `GET /api/v1/summary`, `GET /api/v1/departments` and `GET /api/v1/content`.
- [ ] Configure the Worker route for `/api/*` on the same custom domain, or configure a separate API hostname and matching frontend API base/CORS before launch.
- [ ] Never expose Cloudflare API tokens in GitHub source or browser code.

## 4. Protect the admin area

- [ ] Create a Cloudflare Access self-hosted application for the production hostname and path `/admin*`; also protect `/api/admin/*`.
- [ ] Allow only the owner's identity; enable MFA.
- [ ] Set Worker variables `CF_ACCESS_TEAM_DOMAIN` (team hostname only, e.g. `team.cloudflareaccess.com`) and `CF_ACCESS_AUD` (the Access application's audience tag).
- [ ] Insert the owner's exact Cloudflare Access subject and matching email into `admin_members` with role `super_admin` and status `active`; never guess the subject.
- [ ] Confirm unauthenticated visitors cannot open `/admin` or `/api/admin/*`.
- [ ] Verify `GET /api/admin/me` and `GET /api/admin/summary` succeed only for an active member with the required permission.
- [ ] Admin write APIs remain disabled until separate action-level authorization, validation, audit and abuse controls are implemented.

## 5. Before announcing the portal

- [ ] Confirm homepage, mobile navigation, language toggle, search, category pages and official links.
- [ ] Confirm there are no invented live metrics or unverified scheme/job records.
- [ ] Add the final sitemap after the production domain is known.
- [ ] Review disclaimer, privacy, contact and corrections process.
- [ ] Verify Cloudflare WAF, rate limits, backup/export and restore process.
- [ ] Add Search Console/Bing Webmaster verification after domain control is established.

## Important current limitations

- No Cloudflare D1 database has been provisioned in this repository's deployment configuration.
- No production domain/Pages hostname has been confirmed in source control.
- No official department or content records have been imported into D1.
- Source scanning is deliberately disabled pending per-source terms/robots review and SSRF-safe fetching.
- WhatsApp, AI provider, social publishing, weather/AQI and gold/silver feeds are not connected.
- Cloudflare Access is not yet configured and Worker-side JWT/membership enforcement is still pending.

A frontend Pages deployment can make the public shell accessible, but it must not be described as a fully operational live portal until the API, D1, domain routing and access protections are verified.
