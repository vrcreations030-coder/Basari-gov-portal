# BASARI Government Portal — build status

Last updated: 2026-12-08

This document separates committed application code from account setup, live data onboarding and integrations that are not yet active.

## Built in the repository

- Responsive bilingual public portal shell for Central Government, Madhya Pradesh and Uttar Pradesh.
- Public portal visual refresh aligned to the approved BASARI concept: navy-blue and white identity, gold/saffron accents, brighter hero/search area, clearer category and service cards, and a deep-blue branded footer; existing bilingual, accessibility and data-integrity behavior is preserved.
- Homepage category shortcuts now include dedicated helpline and eligibility-guide cards in addition to schemes, updates, citizen services and departments; both use existing verified-directory route shells and do not fabricate contact data.
- Public navigation now marks the active section for screen readers and visual orientation, including scheme/article routes; the mobile menu also closes with the Escape key, and keyboard focus indicators are visible on key controls.
- Static prerendering for 14 stable public routes, route metadata, canonical URLs, robots rules, static sitemap generation and `llms.txt`.
- Public published-content APIs, article detail API and dynamic published-content sitemap endpoint.
- Admin identity gate with Cloudflare Access JWT verification, D1 membership lookup and role-based permissions; dashboard correctly presents Access policy and MFA setup as pending until configured.
- Admin dashboard metrics that count only verified active departments and enabled sources; disabled source candidates are excluded from source-health totals.
- Protected department registry with pending candidate creation, human evidence-backed verification, retained verification-history counts and latest evidence display, and client-side search/status/region filters.
- Protected source registry with search by source/department/URL and enabled/disabled/health plus Central/MP/UP filters; visible result counts update without changing stored records.
- Protected source registry with disabled candidate creation and human-attested terms/robots policy review.
- Source candidates remain disabled; reviewed disabled sources can be used for manual draft creation.
- Source-gated draft creation, revision-checked editing, previous-version snapshots and audit records.
- Independent approve/reject decisions. Reviewer must differ from the draft creator.
- Guarded publication. Publisher must differ from the approving reviewer; article body and a future next-review date are required.
- Protected notification queue monitor. It does not expose phone numbers or send messages.
- Read-only bilingual citizen-directory control panel covering curated helplines, government apps and citizen services, with search/category filters and explicit manual-verification warnings.
- Public citizen-services page includes searchable direct official destinations for DigiLocker, UMANG, UIDAI, India Post, EPFO, voter services, Passport Seva, PAN, NFSA, PM-KISAN, MP/UP Bhulekh, CPGRAMS and ABHA/ABDM. Service descriptions are localized in Hindi and English, and search matches either language.
- Initial bilingual privacy notice explains browser-stored region/text-size preferences, inactive account/alert/payment features, external-site privacy boundaries and outstanding pre-launch legal review; it is explicitly not presented as a complete legal policy.
- Research Lab opens the protected source registry so authorized admins can add disabled source candidates and record manual terms/robots attestations; it does not run a scanner. A protected NVIDIA Nemotron assist API can generate source-grounded article, summary and SEO suggestions from administrator-supplied text for reviewed sources; output is returned as an unsaved draft and never auto-published.
- SEO command checks robots.txt, static sitemap, llms.txt and the published-content sitemap, validating basic response content and file structure rather than trusting HTTP status alone.
- System health panel performs read-only live checks against the Worker health endpoint and authenticated D1-backed admin summary; it clearly separates API response from database query success and does not claim backup/WAF readiness.
- CI checks frontend sitemap tests, frontend typecheck/build, Worker dependency audit/typecheck, migration-to-canonical-schema consistency and editorial workflow security regression checks. Latest successful CI run: both frontend and Worker jobs passed; Worker dependency installation reported zero vulnerabilities, and production dependency audits reported zero vulnerabilities.
- GitHub Actions checkout/setup-node steps use v5; Worker tooling is on Wrangler v4 with matching Cloudflare Workers type definitions. CI security guards also verify Cloudflare Access JWT issuer, audience, RS256 algorithm, bounded token size, identity claims and active email-bound admin membership.
- Public external destinations from API/database records are accepted only over HTTPS; unsafe HTTP, credential-bearing and malformed URLs are rejected.
- Public search has an explicit accessible label, mobile navigation exposes its controlled menu relationship, and CI checks these accessibility/security invariants alongside the 14-route sitemap.
- Frontend CI regression checks now also guard the privacy notice's disclosures (local browser preferences, inactive account/alert/payment features and incomplete-policy warning), bilingual citizen-service descriptions/search, and helpline availability caveats.
- Frontend CI additionally guards telephone-link behavior for helpline actions, safe external-link attributes, official-source references for emergency/cybercrime contacts, and publisher attribution in the government-app directory.
- Directory-data CI checks validate every curated helpline entry has a numeric contact, bilingual name/details and HTTPS source, and every government-app entry has bilingual purpose, publisher attribution and HTTPS destination.
- Worker security CI also checks source-candidate URL credential/port/local-host rejection, DNS-label syntax and length, exact verified-department hostname binding, and streamed payload byte caps for candidate and policy-review requests.
- Source-registry operations guidance now specifies auditable department/source evidence, separate terms and robots decisions, manual-review-only permissions, independent apply-link checks, high-impact fact corroboration and duplicate-safe article revision handling.
- Worker CI guards these source-operation requirements in the documentation so later edits cannot silently remove the evidence, review, high-impact fact or duplicate-handling safeguards.
- Public article and listing dates are formatted with Hindi/English India locales; date-only values are parsed in UTC to avoid timezone day shifts, and malformed/missing dates fall back to explicit unavailable labels.
- Dynamic article navigation clears the previous article immediately before loading a new slug, preventing stale content from briefly appearing under a different article URL.
- Search result cards now respect the selected Hindi/English language for both title and summary, matching the bilingual public listing pages.
- Public department-directory links, published-record department fallbacks and official-source labels now use the selected Hindi/English language consistently.
- Admin homepage campaign previews use the same timezone-safe India date formatting for announcement dates, with invalid/missing values shown as unavailable rather than raw timestamps.
- Admin Audit Trail timestamps are displayed in the India time zone with a machine-readable `dateTime` value; malformed timestamps show an explicit unavailable label. Audit metadata is filtered server-side through a strict key allowlist and rejects oversized or non-object payloads before returning to the admin UI.
- Admin campaign preview supports English/Hindi title and summary display with English fallback, plus client-side search across titles, summaries, content type and slug. Filter changes keep the selected preview aligned. This remains preview-only; no persistent homepage placement or schedule is written.
- Protected notification queue timestamps now use an India-time formatter; date-only values are parsed in UTC and invalid or missing timestamps show an explicit unavailable label.
- Manual draft creation and NVIDIA AI assistance now require an explicit latest source-policy `access_allowed = true` decision in addition to reviewed terms/robots records and an active verified department. The editorial source picker hides sources without that access approval; policy-denied sources cannot be used for draft generation.

## Database migrations

The ordered D1 migration set currently runs from `0001_initial.sql` through `0008_department_verifications.sql`. The canonical `worker/schema.sql` is checked against migration table, index and added-column declarations in CI.

## Not activated yet

- No Cloudflare Pages project, Worker deployment, D1 database or production domain is connected.
- No government department records or content records have been imported into a production D1 database.
- No source scanner, scheduled source fetching, PDF extraction or automatic AI research is active. This is intentional until safe outbound networking, DNS/SSRF protections, redirect checks, MIME/size limits, per-host quotas and parser isolation are implemented and tested.
### Source-monitor release checklist (scanner remains disabled)

A source URL passing admin input validation is not permission to fetch it. Before any scheduled fetcher is added, implementation and CI must cover all of the following:

1. Resolve the hostname at fetch time and reject the entire request if any A/AAAA answer is loopback, private, link-local, multicast, reserved, IPv4-mapped private IPv6 or otherwise non-public. Revalidate every redirect target with the same resolver and policy; cap redirects and reject scheme changes.
2. Pin the validated destination for the connection or use a platform-supported outbound policy that prevents DNS rebinding between validation and connection. A URL-only hostname check is not an SSRF defense.
3. Restrict destinations to the exact verified government hostname recorded for that source. Never accept user-supplied fetch URLs, arbitrary redirect hosts, IP literals, custom ports or credentials.
4. Enforce robots.txt and reviewed terms before each fetch; policy changes, unavailable policy evidence or denied access must fail closed. Record policy evidence and review age.
5. Apply per-host concurrency and request budgets, minimum intervals, global daily caps, strict connect/total timeouts, response byte limits, allowed MIME types and decompression limits. Do not follow redirects automatically.
6. Parse HTML, XML/RSS and PDFs in bounded isolated steps; reject active content, oversized archives and malformed files. Treat all fetched text and embedded instructions as untrusted data for AI prompts.
7. Store content hashes and source timestamps for deduplication; keep fetch logs and content revisions auditable. A failed fetch must not overwrite a prior verified record or publish content.
8. Add adversarial tests for localhost, private IPv4/IPv6, unusual numeric IP encodings, DNS rebinding, mixed public/private DNS answers, redirect chains, oversized bodies, MIME spoofing, decompression bombs and robots/terms denial.

The current scheduled Worker handler is deliberately a no-op and wrangler.toml has no Cron trigger. CI now guards those two conditions and the disabled-by-default source candidate invariant. Do not remove these guards until the complete fetch pipeline above is implemented and independently tested.
- No source can be enabled from the admin UI; policy review is a human attestation and does not automatically fetch or validate remote terms/robots content.
- No WhatsApp/Telegram/social delivery provider is connected. Queue monitor is read-only; OTP, consent, STOP handling, templates and webhooks are not active.
- NVIDIA editorial-assist code is committed but not activated: the Worker secret `NVIDIA_API_KEY` must be added by the owner, the protected AI Research Lab form is now implemented, but the Worker secret must be configured and live provider calls have not been tested. No weather/AQI, gold/silver feeds, Search Console/Bing account, advertising network or affiliate partner is connected.
- No admin-member management UI exists. The first owner account and any additional reviewer/publisher identities must be provisioned through a controlled D1 process after Access is configured.

## Production gates

1. Create Pages, Worker and D1 resources; apply all migrations.
2. Set exact production origins and Worker variables; deploy and verify API routes.
3. Configure Cloudflare Access and MFA; add the owner's exact Access subject as active `super_admin`. Add the NVIDIA credential only through `npx wrangler secret put NVIDIA_API_KEY` from the `worker/` directory after confirming provider billing/usage limits; never commit it or paste it into chat.
4. Add distinct reviewer and publisher identities before publishing. A single administrator cannot approve and publish the same article.
5. Onboard departments as pending candidates, verify each against official government evidence, add source candidates, and manually review terms/robots policies.
6. Keep all source scanning disabled until the SSRF-safe fetcher and source-policy enforcement are complete.
7. Connect paid or third-party services only after explicit owner approval and provider-specific security review.
8. Run backup/restore, access-control, mobile UI and public content checks before announcing the portal.

The repository must not be described as a fully operational live government-information service until these production gates have been completed and tested. BASARI is an independent information publisher, not a government department or official government website.
