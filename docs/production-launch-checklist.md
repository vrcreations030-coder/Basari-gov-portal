# Production launch checklist

This checklist separates code that is committed from services that require the owner's Cloudflare account and a confirmed domain.

## 1. Deploy the public frontend

- [ ] Open Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
- [ ] Select `vrcreations030-coder/Basari-gov-portal`, branch `main`.
- [ ] Framework preset: Vite (or None).
- [ ] Build command: `npm run build`.
- [ ] Build output directory: `dist`.
- [ ] Build environment: Node.js 22 or newer.
- [ ] Set Pages build environment variable `SITE_URL` to `https://basari-gov-portal.pages.dev` (or replace it later if a custom domain becomes canonical). The build generates `sitemap.xml` for stable public routes only when this variable is valid.
- [ ] Deploy and note the assigned `*.pages.dev` hostname.
- [ ] Do not publish the admin URL until Cloudflare Access protection is enabled.

## 2. Provision D1

From the repository's `worker/` directory:

```bash
npx wrangler d1 create basari-gov-portal
```

- [ ] Copy the returned database ID into `worker/wrangler.toml`.
- [ ] Apply all ordered migrations (currently `0001`–`0008`): `npx wrangler d1 migrations apply basari-gov-portal --remote`.
- [ ] Verify tables exist before deploying the API.

## 3. Deploy the API

- [ ] Set `ALLOWED_ORIGIN` to the exact production Pages/custom-domain origin (scheme + hostname, no trailing slash).
- [ ] Set Worker variable `PUBLIC_SITE_URL` to the exact canonical HTTPS public-site URL (including any base path, without query/fragment). This enables `GET /api/v1/sitemap.xml`, which lists currently published article URLs; it returns 503 until configured.
- [ ] Set `ENVIRONMENT=production`.
- [ ] Deploy from `worker/` using `npx wrangler deploy`.
- [ ] Confirm `GET /api/health`, `GET /api/v1/summary`, `GET /api/v1/departments` and `GET /api/v1/content`.
- [ ] For same-host routing, configure the Worker route for `/api/*` and leave Pages `VITE_API_BASE_URL` blank.
- [ ] For a separate Worker hostname, set Pages build environment variable `VITE_API_BASE_URL` to the Worker HTTPS origin (no trailing slash), set Worker `ALLOWED_ORIGIN` to the exact Pages origin, and confirm the CSP in `public/_headers` allows that API hostname. The current CSP permits `*.workers.dev`; custom API domains must be added explicitly.
- [ ] Never expose Cloudflare API tokens in GitHub source or browser code.

## 4. Protect the admin area

- [ ] Create a Cloudflare Access self-hosted application for the production hostname and path `/admin*`; also protect `/api/admin/*`.
- [ ] Allow only the owner's identity; enable MFA.
- [ ] Set Worker variables `CF_ACCESS_TEAM_DOMAIN` (team hostname only, e.g. `team.cloudflareaccess.com`) and `CF_ACCESS_AUD` (the Access application's audience tag).
- [ ] Insert the owner's exact Cloudflare Access subject and matching email into `admin_members` with role `super_admin` and status `active`; never guess the subject.
- [ ] Before using editorial review/publication, provision separate active reviewer and publisher identities in `admin_members`; the Worker intentionally blocks the draft creator from reviewing their own draft and blocks the approving reviewer from publishing it. There is no member-management UI yet, so use a controlled D1 administration process with exact Access subjects.
- [ ] Confirm unauthenticated visitors cannot open `/admin` or `/api/admin/*`.
- [ ] Verify Pages sends `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow, noarchive` on `/admin*`; keep the Cloudflare Access gate as the actual security boundary.
- [ ] Verify `GET /api/admin/me` and `GET /api/admin/summary` succeed only for an active member with the required permission.
- [ ] In Admin → Security & system, confirm the live Worker health and protected D1 summary checks match the deployed environment; record backup/restore, WAF and MFA checks separately.
- [ ] Admin writes include pending department onboarding and evidence-backed verification, source-gated draft creation/editing, disabled source-candidate registration, human-attested terms/robots policy review, immutable independent editorial review, and guarded publishing. Verify that the reviewer differs from the draft creator and the publisher differs from the reviewer. Source enable/approval, scanning, archive and admin-member write APIs remain unavailable.

## 5. Before announcing the portal

- [ ] Confirm homepage, mobile navigation, language toggle, search, category pages and official links.
- [ ] Review every citizen-directory destination and confirm current number, publisher, state availability and destination before production; the Admin directory panel is a curated read-only reference, not an automated link monitor.
- [ ] Open `view-source:` for each of the 14 prerendered public routes and confirm route-specific title, description and visible main heading are present before JavaScript runs.
- [ ] Confirm dynamic article detail pages render correctly after the published-content API responds; article-specific static prerendering is not part of the 14-route build.
- [ ] Confirm there are no invented live metrics or unverified scheme/job records.
- [ ] Open `/sitemap.xml` after deployment; use Admin → SEO to confirm the response contains an XML URL-set (not just HTTP 200), then submit it to Search Console/Bing Webmaster for stable public routes.
- [ ] Open `/api/v1/sitemap.xml` on the API origin (or same-host `/api/v1/sitemap.xml`) and submit it separately; it lists published article URLs and refreshes from D1. It requires `PUBLIC_SITE_URL` and a working D1 database.
- [ ] Complete and legally review the privacy policy before collecting personal data or enabling alerts, OTP, accounts or analytics.
- [ ] Publish editorial standards, AI disclosure, correction handling, retention/deletion and third-party processor disclosures.
- [ ] Connect a persistent corrections/contact inbox and test its response workflow; the current public Contact page is informational only.
- [ ] Review disclaimer, privacy, contact and corrections process.
- [ ] Verify Cloudflare WAF, rate limits, backup/export and restore process.
- [ ] Add Search Console/Bing Webmaster verification after domain control is established.

## Important current limitations

- No Cloudflare D1 database has been provisioned in this repository's deployment configuration.
- The confirmed public Pages hostname is `https://basari-gov-portal.pages.dev`. Set Pages build variable `SITE_URL` to this exact origin before the next build; Worker `PUBLIC_SITE_URL` and `ALLOWED_ORIGIN` are now configured to this origin in `worker/wrangler.toml`.
- The production build now server-renders 14 stable public routes to static HTML with route-specific titles, descriptions and canonical URLs when `SITE_URL` is configured. Dynamic article detail pages still depend on the published-content API at runtime and are not individually prerendered. Search results remain noindex.
- No official department or content records have been imported into D1.
- Source scanning is deliberately disabled pending per-source terms/robots review and SSRF-safe fetching.
- WhatsApp/Telegram/social providers are not connected. The Admin broadcast module currently monitors the protected queue only; it does not send messages. WhatsApp opt-in, OTP verification, STOP handling, approved templates and provider webhooks must be implemented and tested before outbound delivery.
- AI provider, weather/AQI and gold/silver feeds are not connected.
- Worker-side Cloudflare Access JWT signature/issuer/audience validation and active D1 membership enforcement are implemented; the Access application, MFA policy, Worker variables and owner membership record still require account setup.

A frontend Pages deployment can make the public shell accessible, but it must not be described as a fully operational live portal until the API, D1, domain routing and access protections are verified.
