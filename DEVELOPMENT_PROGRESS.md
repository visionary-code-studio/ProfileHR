# ProfileHR development progress

## Scope and safety

Active application: `ProfileHR-Business-v2.2.0-complete/ProfileHR-Business`.
The sibling `ProfileHR` directory is a legacy DOM-scraping prototype and is excluded from release work. Preserve it as historical source, not as the distribution package.
No existing database records, volumes, credentials or migration history will be reset. No publication or live payment operations are authorized by this plan.

## Phase 1 — audit completed

Read project inventory, README, package configuration, environment templates, all business API routes, auth, analysis, web and extension code, Prisma schema and three migrations, billing/retention scripts, Docker/Render configuration and operational documentation. No local AGENTS.md found. Git resolves to an ancestor user-profile repository; do not stage unrelated files or change its branches.

Architecture: CommonJS Node/Express, Prisma/PostgreSQL, plain HTML/CSS/JavaScript web portal, Manifest V3 popup/options extension. No frontend framework or AI service. Eleven database models cover users, organizations, keys, consent, candidates, reports, subscriptions, usage, invites, webhook events and reset tokens.

Working foundations: registration/login/reset, tenant-scoped candidate intake, report JSON persistence, Free/Starter/Pro/Agency entitlements, five-seat Agency invitations, revocable extension keys, raw-body Razorpay signature verification, webhook event deduplication, retention script, browser Print/Save PDF without plan restrictions.

Gaps: combined transient URL analysis; no repository route/content understanding; follower/activity scoring; no triage/job matching/post assessment; reports require candidate relation and only latest view; quota check/increment races; JWT survives password reset; broad extension-key authority; no billing verification/history/reconciliation/plan changes; non-idempotent plan script; green/dark UI; missing actual policy pages despite links; no production/store assets or integration tests. Documentation contains stale claims.

Baseline validation: Node 22.19.0/npm 10.9.3 available. All 5 existing analysis tests pass. Dependencies not installed. Docker daemon unavailable; PostgreSQL integration tests and migrations cannot yet run. Environment values were not printed. No database changes.

## Implementation plan / checklist (written before code changes)

1. [x] Audit architecture and establish baseline.
2. [ ] Redesign existing web and extension styles with requested blue/white/black tokens, responsive layout, focus states, print support. Validate syntax and browser rendering.
3. [ ] Add shared strict URL detection; independent persisted GitHub/LinkedIn/repository endpoints; authorised LinkedIn submission workflow; extension statuses/idempotency; additive report metadata migration. Test platform isolation and validation.
4. [ ] Fetch bounded public GitHub repository metadata/README/manifests; separate facts from inference; evidence-linked skills. Optional server-side AI adapter only with explicit configuration; deterministic fallback disclosed.
5. [ ] Separate transparent evidence scoring and six-category triage; unknown values excluded; no social metrics. Test missing data, weights, organization attribution.
6. [ ] Specific documentation and authorised post improvement suggestions, with data limitations. Test empty/partial inputs.
7. [ ] Job title/description/required/preferred skill matching with evidence, unknowns, confidence and interview questions; no automated hiring decisions. Test skill boundaries and missing evidence.
8. [ ] Tenant-scoped report history/detail/delete, deep links and full print/PDF; all plans eligible; atomic quota/persistence. Test isolation and concurrency using an isolated test database when available.
9. [ ] Continue Razorpay flow: payment verification, reconciliation/history, safe plan changes, idempotent plan setup; lifecycle unit/integration fixtures. No claim of Test/Live E2E completion without configured provider testing.
10. [ ] Auth hardening, redacted errors/logging, security regression tests, release package/store listing/privacy drafts, deployment and backup runbooks. Record external release gates explicitly.

## Validation policy

Each phase records implementation/files/database changes/tests/results/limitations before moving on. Local checks do not establish production readiness. Provider verification, live payments, deployed HTTPS, store submission and restore drills remain separate release gates. Existing records are never used as disposable test fixtures.

## Phase 2 — design implementation, verification partial

Implemented the requested palette across existing portal, popup and settings, retaining controls and flow. Added responsive cards, readable form labels, keyboard focus, reduced-motion handling and print adjustments. Modified `server/public/styles.css`, `server/public/index.html`, `extension/popup.css`, `extension/options.css`. No database changes. JavaScript syntax checks and all 5 baseline tests pass. Browser preview cannot reach localhost (connection timeout); visual/mobile acceptance remains pending, so this phase is not marked fully complete. Continue with platform workflow implementation while preserving this gate.

## Phase 3 — independent workflows implemented; database E2E pending

Added shared strict URL detection (`extension/platform.js`, mirrored in `server/public/platform.js`), independent `/api/analyses`, compatibility single-URL endpoint, tenant report list/detail/delete, atomic transactional quota/save, persisted request idempotency, and public GitHub profile/repository adapter. Reworked popup and portal analysis controls to show only the selected platform. LinkedIn requires supplied information/source; unavailable information directs recruiters to consent requests. Legacy candidate reports now select one platform; GitHub extension endpoint is GitHub-only. Extension handles revoked auth, API errors and repeated requests without additional charges.

Files: new `server/src/{independent,github,report-store,platform.test}.js`; modified `index.js`, public app/index, extension manifest/popup/options. Migration `202612200001_independent_reports` makes candidate relation optional and adds source URL, requester, idempotency and expiry fields without modifying records. Migration not applied. Seven pure tests pass; JS syntax passes. PostgreSQL integration, Chrome loading and visual checks remain pending. Original audit correction: policy pages do exist as client-rendered draft templates in app.js; their disclosures are stale, not absent.

## Phase 4 — evidence understanding and Gemini adapter

Implemented bounded GitHub README/root manifest retrieval, declared dependencies, purpose explanations, repository facts with IDs/source URLs, explicit architecture inference and unassessed complexity, and LinkedIn skills linked to supplied experience/education/certifications. Wired independent and candidate report generation to `intelligence.js`. Added server-only Gemini adapter configured for user-requested `gemini-3.5-flash-lite`, disabled until credentials and per-request consent are present. It sends only public repository evidence, rejects invalid citations, and labels AI output as unverified inference; unavailable provider output falls back explicitly.

Files: `github.js`, new `understanding.js`, `intelligence.js`, `gemini.js`, `understanding.test.js`, `index.js`, `.env.example`. No additional schema change. Four new understanding/AI tests and two detection tests pass. Existing dependencies installed, lockfile created; no new runtime dependency. Actual Gemini model access/inference and GitHub live retrieval remain unverified. Full source-level architecture/complexity assessment is intentionally not claimed from limited samples.

## Phase 5 — transparent scores and triage

Implemented separate versioned GitHub/LinkedIn evidence presentation models, explicit formula/weights, component explanations and evidence IDs, confidence/coverage, unknown exclusion and all six triage categories. Removed followers/connections/recency from legacy score functions too. Implementation complexity remains unknown without source review; no organization-to-person attribution or automatic hiring decision. Files: `scoring.js`, `scoring.test.js`, `intelligence.js`, legacy `analysis.js` and updated semantic regression tests. No schema changes. Twelve analysis/scoring/understanding tests pass. Scores are disclosed English-language presentation heuristics, not validated hiring assessments; job relevance and visual report rendering follow in later phases.

## Phase 6 — actionable improvements

Added repository-specific setup/usage/architecture/testing/contribution recommendations and authorized-post relevance, technical-detail, communication and consistency observations. Unavailable posts remain explicitly unavailable, without fetching LinkedIn. Files: `improvements.js`, `improvements.test.js`, `intelligence.js`. No database changes. Both new tests pass; Prisma schema validation passes. Post assessment is a disclosed structural heuristic, not a language-quality or personality judgment; cross-post consistency remains unassessed without dated samples.

## Phase 7 — job requirement matching

Added validated job title/description/required/preferred inputs, alias-normalized evidence matching, weighted requirement coverage (required 2, preferred 1), missing evidence, relevant experience, low/unavailable confidence and skill-specific interview questions. Portal analysis includes the optional job form. Files: `matching.js`, `matching.test.js`, `intelligence.js`, `independent.js`, `public/app.js`. No schema changes (job/report JSON persists in report). Seven matching/improvement/scoring tests pass and web JS parses. Matching compares explicit skill requirements; it does not infer seniority or suitability from the job description or organization repository ownership. UI workflow verification remains pending.

## Phase 8 — saved report history and complete printable reports

Added paginated workspace history, authenticated report deep links from extension, separate candidate LinkedIn/GitHub actions, full score/weight/evidence tables, six triage sections, skill evidence, AI status, post suggestions, job matching and evidence register. All plans retain Print/Save PDF and copy-full-report. Report dialog has focus management/Escape support and responsive print styles. Standalone reports join the existing retention cleanup policy (script updated, not run).

Files: `public/report-view.js`, `report-view.test.js`, `independent.test.js`, public app/index/styles and retention script. No new schema changes. Renderer/XSS/PDF-availability tests pass. HTTP tests exercise independent retrieval, cross-tenant read/delete rejection, idempotent retry and quota rollback with a transaction fixture; these do not replace real PostgreSQL concurrent-transaction tests. Physical PDF output, authenticated browser UI and migrated database E2E remain pending.

## Phase 9 — Razorpay continuation; provider E2E not completed

Extended the existing integration with Standard Checkout, server-side subscription payment signature verification, signed webhook lifecycle handling, duplicate/stale event guards, provider reconciliation, billing history, cycle-end upgrades/downgrades and cancellation. Quotas remain based on confirmed subscription state. Existing subscription rows are retained when a replacement subscription is created. Plan setup now inventories/reuses matching plans and defaults to inspection; explicit `--create` is needed for provider writes. Added reconciliation script.

Files: new `billing.js`, `billing.test.js`, `scripts/reconcile-billing.js`; updated index/config consumers, checkout UI, plan script and Prisma. Migration `202612200002_billing_history` removes the one-row-per-organization index (does not delete records), adds subscription history fields/EXPIRED state and payment ledger. Schema validates; migration not applied. Eight billing/HTTP tests pass using provider/database fixtures. No payment, plan creation or live provider calls performed. Existing credentials are configured but plan IDs are empty. Test Mode checkout/webhook E2E, payment-method-specific plan changes, tax invoices and live flow are still release gates. Provider success followed by local database failure requires reconciliation; do not claim distributed exactly-once creation.

## Phase 10 — security and release preparation; external gates pending

Implemented session revocation after password reset, narrower extension key permissions, cookie and origin controls, production configuration checks and security regression coverage. Prepared the Manifest V3 extension package, store review notes, privacy copy, deployment guidance and version 2.3.0 metadata. The extension package is `release/ProfileHR-2.3.0.zip`; manual review tasks are in `release/MANUAL_REVIEW.md`. The additive session migration is `202612200003_session_revocation`. No database records were changed or deleted.

Verification: all 35 automated tests pass; `node --check src/index.js` and `prisma validate` pass; extension ZIP has 13 files and passes ZIP integrity check. Earlier local landing-page visual inspection passed. The authenticated dashboard and packaged extension have not been fully exercised in a browser. Fixture-backed tests do not establish PostgreSQL concurrency or Razorpay provider behavior.

Remaining release gates: apply all three migrations to a backed-up production database; run authenticated end-to-end and extension checks; configure and verify Gemini access if AI summaries are desired; set the public HTTPS domain and secrets; verify Razorpay Test Mode checkout, webhook, renewal, failure, cancellation and reconciliation, then separately validate Live Mode; perform database backup/restore and monitoring drills; capture final store screenshots/icons and review privacy text; submit to Chrome Web Store manually. Docker/PostgreSQL were unavailable locally, so migrations and database integration checks were not run. No live payment or store publication was attempted.

Release continuation: added current 2.3.0 workflow to README, exact server-side Gemini setup in `docs/GEMINI_SETUP.md`, corrected the deployment extension test steps, and drafted `release/STORE_LISTING.md`. Documentation-only changes; no schema changes or database actions. The prior 35-test pass and ZIP integrity check remain the latest code validation. Public release still requires the external gates above.

Deployment access check: user selected Render's default HTTPS domain and has Render/PostgreSQL and Razorpay accounts. This workspace has no Render CLI or `RENDER_API_KEY`; its inherited Git remote points to an unrelated IntelliExaChain repository, so no deployment or code push was attempted. Connect the correct ProfileHR repository to Render and configure server secrets there before the external gates can be completed.

Deployment continuation: verified `visionary-code-studio/ProfileHR` is empty and user-facing repository permissions report push access. Initialized an isolated Git repository in the Business project, set that remote, staged only release source/assets (excluding real `.env` and dependencies), and made a local `Prepare ProfileHR 2.3.0 release` commit. GitHub connector writes to this repository still return HTTP 403 `Resource not accessible by integration`, and installed-account listing remains empty after the user reported installing the app. Local GitHub CLI authentication is invalid and shell network access cannot resolve GitHub. No code was pushed and Render remains undeployed. The user needs to verify the GitHub app installation includes this repository and reconnect its ChatGPT GitHub connection, or push the prepared local commit with their own GitHub Desktop/CLI. Render access and production secrets remain external gates.

GitHub push completed: elevated Git access fetched the repository's initial README commit, merged its history without force, and pushed the release to `visionary-code-studio/ProfileHR` main at `c8d011843bb994834193bd4f7105246dffb9f18c`. The remote hash was verified. Render dashboard shows a ProfileHR project with no active services and the repository is available for a new Blueprint. The checked-in blueprint requests paid Starter web and cron plans plus a Basic PostgreSQL plan; provisioning and production secrets remain pending. No Render resource was created and no payment was made.
