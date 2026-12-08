# Official source registry — onboarding plan

## Primary directory of record

Use the Integrated Government Online Directory (IGOD), maintained by the National Informatics Centre, as the discovery index for official government websites. IGOD describes its purpose as a single-point directory for Indian Government websites at Union, State and sector levels.

- IGOD about and scope: https://igod.gov.in/about_us
- IGOD categories: https://igod.gov.in/categories
- Madhya Pradesh departments: https://igod.gov.in/sg/MP/E003/organizations
- Uttar Pradesh departments: https://igod.gov.in/sg/UP/E003/organizations
- Madhya Pradesh state directory: https://igod.gov.in/sg/MP/categories
- Uttar Pradesh state directory: https://igod.gov.in/sg/UP/categories

The current IGOD department category pages show 54 Madhya Pradesh department entries and 53 Uttar Pradesh department entries. These are directory counts, not a guarantee that every department has an active feed or that every listed organization is a department. Reconcile the records against each state's current official portal before enabling scans.

## Central Government

Use IGOD Union Government categories to maintain separate entity types:
- Ministries
- Departments
- Independent Departments
- Attached / Subordinate Offices
- Commissions / Committees
- Statutory / Autonomous Bodies
- PSUs / JVs / Companies / Societies
- Academies / Institutions

Do not add ministry and department totals together as if they were the same organizational level. Keep parent-child relationships in `government_units.parent_id`.

## Source onboarding checklist

For every department or agency:
1. Add a pending department candidate through the protected admin registry; capture its official display name in English and Hindi where available.
2. Verify the official display name and canonical website against an HTTPS government directory or the relevant department portal; store the evidence URL and human review notes before marking the unit verified.
3. Resolve the canonical official website from IGOD and cross-check the state/central portal.
4. Identify announcement pages, press release pages, recruitment notices, scheme pages, RSS feeds or documented APIs.
5. Record source type, canonical URL, expected scan interval and responsible unit.
6. Review terms of use, robots policy, rate limits and whether automated access is permitted.
7. Store a screenshot or source metadata snapshot for audit when appropriate.
8. Register new source candidates with `enabled = 0`. A super-admin can record the terms page, robots.txt URL, explicit access/robots decisions and evidence notes. This is a human attestation, not an automated legal determination. It records review timestamps but keeps `enabled = 0`; manual draft authoring may use the reviewed source, but no fetch or scan starts.
9. Record last check, HTTP status, last success, next check and source health.
10. Verify official apply URLs separately before publishing any citizen-facing post.

## Evidence record and editorial safeguards

For each department verification, retain the exact evidence URL, the official directory or department page used, the reviewer identity, review timestamp and a concise note explaining how the official name and canonical hostname were matched. A government-looking domain alone is not proof that an entity is the correct department.

For each source-policy review, retain:
- Exact source URL and source hostname.
- Terms-of-use URL on that same hostname.
- Root `/robots.txt` URL on that same hostname.
- Separate human decisions for terms/access permission and robots permission.
- Review note, reviewer identity and timestamp.
- The outcome: permitted for manual research/drafting, or blocked.

A positive policy review is a human-recorded assessment, not legal advice and not a grant of permission to crawl. It does not enable the source, schedule a fetch, or authorize a crawler. A negative or unclear decision blocks use of that source for automated research and source-gated drafting until a fresh review resolves it.

For every citizen-facing post:
- Keep the official announcement URL separate from the source registry URL.
- Open and verify the actual application/registration destination independently; do not infer an apply link from a department homepage.
- Record the announcement date, first publication date, last update date and next review date.
- Treat scheme eligibility, money/benefit amounts, recruitment vacancies, age limits, reservation rules and deadlines as high-impact facts requiring a human reviewer and corroboration against the issuing authority's notice.
- Mark unavailable, ambiguous or unconfirmed facts explicitly; never fill gaps with generated assumptions.
- Preserve a revision trail when a notice changes, and update the existing item instead of creating a duplicate post.

## Ingestion safety requirements

- Allowlist approved hostnames. Never accept arbitrary fetch URLs from user input.
- Resolve DNS and reject loopback, private, link-local and cloud metadata IP ranges to prevent SSRF.
- Re-check every redirect target and cap redirect count.
- Enforce per-host rate limits, request timeout, response byte limits and supported MIME types.
- Respect robots policy and source terms. Prefer official RSS/API over HTML parsing.
- Treat fetched HTML/PDF text as untrusted data; never execute it or follow instructions embedded in it.
- Hash normalized content for duplicate detection and retain revision history when the source changes.
- Do not enable automated fetching until source quality, safe outbound networking/SSRF controls, per-host limits, robots enforcement and risk-based editorial rules are implemented.

## First onboarding batches

1. Central: PIB releases, Gazette of India, ministry/department websites and official recruitment bodies.
2. Madhya Pradesh: state portal, department pages, MPOnline/e-District links where officially referenced, MPPSC and ESB notices.
3. Uttar Pradesh: state portal, department pages, official information/public relations releases, UPPSC and UPSSSC notices.

Each named portal must be independently verified before it is inserted as an active source. Directory discovery alone does not authorize scraping or guarantee an API/feed exists.
