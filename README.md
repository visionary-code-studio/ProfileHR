# ProfileHR Business Edition 2.3.0 — development build

Independent platform analysis replaces the combined transient quick check documented below for 2.2.0. Current reports are persisted, and optional repository AI uses server-side Gemini. See [manual release review](release/MANUAL_REVIEW.md) and [development progress](../../DEVELOPMENT_PROGRESS.md) for validation status. Apply the checked-in migrations to an isolated staging database before upgrading an existing deployment.

## Current 2.3.0 workflow

- The extension detects only a GitHub profile, GitHub repository, or LinkedIn member URL in the active tab. Each analysis saves its own report to the authenticated workspace.
- GitHub uses bounded public API evidence. LinkedIn content is supplied by a candidate or another formally authorised source; the extension never extracts LinkedIn page content.
- Reports include evidence, separate platform scoring, triage, improvements, optional job matching and browser Print / Save as PDF on every plan.
- `server/.env.example` lists required deployment settings. See [deployment](docs/DEPLOYMENT.md), [Gemini setup](docs/GEMINI_SETUP.md), and [manual release review](release/MANUAL_REVIEW.md). Keep keys on the server.
- Public launch remains gated on migrated PostgreSQL, real browser and Razorpay checks, production operator/privacy details, and Chrome Web Store review.

## Archived 2.2.0 documentation

# ProfileHR Business Edition — India

**Version:** 2.2.0  
**Business model:** monthly subscriptions (INR)  
**Delivery:** Manifest V3 Chrome extension + recruiter web portal + Node/Express API + PostgreSQL + Razorpay Subscriptions.

ProfileHR Business turns candidate-authorized professional profile information and selected public GitHub metadata into a readable profile brief. It is designed as a recruiter workflow aid, not a hiring decision engine.

## Important LinkedIn compliance change

The previous prototype included a content script that inspected LinkedIn page DOM. That behaviour is removed from this commercial build. LinkedIn's published Help guidance says it does not permit third-party browser extensions or other software that scrape/copy profile data, modify the site or automate activity. This extension has **no LinkedIn content script, LinkedIn host permission, or LinkedIn page access**.

Instead, a recruiter creates a one-time candidate intake link. The candidate opens the ProfileHR-hosted form and voluntarily supplies the information they choose to share, including any LinkedIn details, follower/connection counts and post-recency details. A consent checkbox, timestamp and notice version are recorded. ProfileHR does not use a LinkedIn API in this build. LinkedIn API terms also restrict the use of API Content in employment reports unless LinkedIn expressly permits that purpose in writing.

GitHub analysis retrieves public user profile and repository metadata from the GitHub REST API for the username supplied by the candidate. No private repository access is requested.

## Product capabilities

- Recruiter registration and sign-in (bcrypt password hashing, signed JWT sessions).
- Forgot-password flow with a hashed, one-time reset token, 30-minute expiry, rate limiting, and SMTP delivery in production. Local Docker mode provides a reset link only on localhost.
- Workspace isolation for candidate submissions, reports, subscriptions, API keys and usage.
- One-time candidate consent links with 14-day expiry and link renewal.
- Candidate-submitted LinkedIn fields; no LinkedIn scraping or page DOM access.
- Chrome extension LinkedIn-tab workflow: detects the active LinkedIn member URL, asks recruiter for the matching GitHub URL, and produces a combined transient brief. It does not read LinkedIn page content.
- Optional LinkedIn activity/post recency, follower/connection counts and skills inputs in the extension, restricted to candidate-provided or otherwise authorized information.
- Transparent LinkedIn and GitHub evidence indices with coverage, component labels and missing-data handling; not employability or job-fit scores.
- No-intake-form URL quick check in the recruiter dashboard: LinkedIn URL reference + GitHub public REST API metadata; transient output, not persisted.
- Public GitHub profile, repositories, languages, topics and latest observed push.
- Evidence index with visible component weights, missing-data exclusion and warnings.
- Saved report records (view latest saved report), copy report text and browser print / Save as PDF, candidate deletion.
- Monthly report quotas: Free 10, Starter 100, Recruiter Pro 500, Agency 2,000.
- Razorpay recurring subscription creation, raw-body HMAC webhook verification, duplicate-event protection, cancellation request and webhook state ordering guard.
- Agency team invites for up to five seats.
- Revocable extension API keys; key hashes, not raw keys, are stored on the server. Recruiter workspace lists and revokes issued keys.
- Configurable candidate retention (30–365 days; default 180), scheduled cleanup script and redacted consent-event retention.
- Chrome extension detects a LinkedIn profile URL from the active tab, lets the recruiter enter a matching GitHub URL and authorized LinkedIn facts, and calls the authenticated URL-analysis endpoint. Candidate-specific saved reports continue to require candidate-submitted consent. No LinkedIn page DOM access or scraping is included.

## Project layout

```text
ProfileHR-Business/
├── extension/                    # Chrome Manifest V3 package
│   ├── manifest.json
│   ├── popup.html / popup.css / popup.js
│   ├── options.html / options.css / options.js
│   └── assets/
├── server/
│   ├── src/                       # Express API, auth, analysis, webhook logic
│   ├── public/                    # Web portal / candidate intake UI
│   ├── prisma/schema.prisma
│   ├── prisma/migrations/         # Versioned PostgreSQL migrations
│   ├── scripts/                   # Razorpay plan creation / retention cleanup
│   ├── Dockerfile
│   └── package.json
├── docs/                          # Architecture, API, compliance, billing, launch
├── docker-compose.yml
├── render.yaml
└── README.md
```

For a guided Windows replacement that preserves your original database, follow `docs/START_OVER_WINDOWS.md`.

## Local setup

Requirements: Windows 10/11, Docker Desktop with Linux containers, and Chrome. Node.js is needed only when running tests outside Docker.

### Windows / Docker Desktop setup

1. Extract this ZIP into a new folder, for example `C:\ProfileHR-v2.2.0`.
2. Copy the environment templates in PowerShell:
   ```powershell
   Copy-Item .\.env.example .\.env
   Copy-Item .\server\.env.example .\server\.env
   ```
3. Open `server\.env` and replace `JWT_SECRET` with a long random value (at least 32 characters). The included value is for local development only.
4. Choose the database volume in the root `.env` file:
   - Fresh workspace: keep `PROFILEHR_DB_VOLUME=profilehr_v220_pgdata`.
   - Reuse the original ProfileHR database from the earlier v2.1.0 setup: set `PROFILEHR_DB_VOLUME=profilehr-business_profilehr_pgdata`. Stop/remove the old containers first (see `docs/PASSWORD_RECOVERY.md`); do not delete the volume.
5. Start the application with a separate Docker project name:
   ```powershell
   docker compose -p profilehr_v22 up --build -d
   ```
6. Open `http://localhost:4000`. The app applies any pending Prisma migration automatically.
7. On the sign-in page, use **Forgot password?**. In this local Docker setup the app displays a one-time reset link on screen; it expires in 30 minutes and works once.
8. To install the Chrome extension, open `chrome://extensions`, remove the old unpacked ProfileHR extension, enable Developer mode, choose **Load unpacked**, and select this package's `extension` folder.

The local Compose file binds the app only to `127.0.0.1` and enables local reset-link display. Never expose this local mode to the public internet. Production must disable `PASSWORD_RESET_LOCAL_LINK` and configure SMTP. See `docs/PASSWORD_RECOVERY.md`.

### Tests

Run the deterministic analysis tests from `server`:
```bash
npm install
npm test
```

The Docker container applies the checked-in Prisma migrations before starting the server. Do not use the sample database password or local JWT secret in a public deployment.

## Razorpay setup (India)

1. Activate a Razorpay merchant account and Subscriptions for your business. Complete Razorpay's business verification and any required approvals.
2. Use **Test Mode** first.
3. Create three monthly plans in Razorpay Dashboard, or run the helper after setting test credentials:
   ```bash
   cd server
   npm install
   node scripts/create-razorpay-plans.js
   ```
   The script prints plan IDs. Store them in `RAZORPAY_PLAN_STARTER_ID`, `RAZORPAY_PLAN_PRO_ID` and `RAZORPAY_PLAN_AGENCY_ID`.
4. Plan values must match the product price table:
   - Starter: ₹499 per month (`49900` paise)
   - Recruiter Pro: ₹1,499 per month (`149900` paise)
   - Agency: ₹4,999 per month (`499900` paise)
   Currency: INR; period: monthly; interval: 1.
5. Configure Razorpay webhook URL as `https://YOUR_DOMAIN/api/webhooks/razorpay` and set a distinct webhook secret in `RAZORPAY_WEBHOOK_SECRET`.
6. Subscribe to at least:
   - `subscription.authenticated`
   - `subscription.activated`
   - `subscription.charged`
   - `subscription.pending`
   - `subscription.halted`
   - `subscription.cancelled`
   - `subscription.paused`
   - `subscription.resumed`
   - `subscription.completed`
7. Add live credentials only after Test Mode passes. Never expose the Razorpay key secret or webhook secret to the browser, extension, source repository or logs.

The application activates paid access only after a valid webhook changes the subscription to ACTIVE. The app creates a finite 120-cycle subscription request (10 years at monthly frequency) because Razorpay's API requires a cycle count. Monitor approaching completion and renew/re-subscribe before the last cycle.

## Chrome extension setup

1. Deploy the web/API origin over HTTPS.
2. Open `extension/manifest.json`. No LinkedIn permissions are present. The manifest uses optional HTTPS host permissions; the settings page requests only the exact ProfileHR origin entered by the user.
3. Open `chrome://extensions`, enable Developer mode, select **Load unpacked**, and choose the `extension/` folder.
4. Sign in to the ProfileHR web portal. In Workspace → Chrome extension, create an extension API key. Copy it once.
5. Open extension Settings, enter the deployed ProfileHR origin and API key, and approve that exact origin permission in Chrome.
6. For a self-hosted deployment, copy the extension ID shown at `chrome://extensions` into `CHROME_EXTENSION_ID` in `server/.env`, then restart the app so CORS allows that extension origin. For unpacked local extensions, the ID may change if the extension is loaded from a different folder; update the environment value accordingly.
7. Open a LinkedIn member profile. The extension detects only the URL. Enter the matching GitHub profile URL and any candidate-provided / otherwise authorized LinkedIn facts, confirm the lawful-basis statement, and click **Analyze both profiles**.
6. Open a GitHub user profile. Click ProfileHR → Analyze consented candidate. The GitHub username must match a candidate-submitted consented candidate in the workspace.
7. For Chrome Web Store publication, upload the `extension/` folder as a ZIP, use screenshots and accurate privacy disclosures, identify ProfileHR's business as the seller, and publish the policy URL. Store review is not guaranteed.

If you set a specific `CHROME_EXTENSION_ID`, configure that exact extension origin in `CHROME_EXTENSION_ID` on the API server for CORS. Test the CORS handshake with the production packaged extension ID before publishing widely.

## Deployment

See `docs/DEPLOYMENT.md`. A Render blueprint is included in `render.yaml`. The service requires a managed PostgreSQL database, HTTPS, secrets configured as environment variables, a Razorpay webhook endpoint and a daily retention cron job. Use your real domain and business contact details before accepting paying customers.

## Operational / legal pre-launch blockers

This is an implementation scaffold, not a fully audited production service or legal opinion. Before real candidate data or live payments:

- Have Indian privacy counsel review the DPDP Act/Rules role allocation, lawful basis, notices, rights workflow, retention and cross-border processors. The statutory phased commencement schedule is in the Gazette; obligations may apply earlier under other laws/contracts.
- Replace placeholder legal/business operator details and `support@profilehr.in` with your real legal entity, address, grievance contact and working support inbox.
- Configure and verify production SMTP delivery for password resets, add MFA for owners, support escalation, security monitoring and database backup/restore drills.
- Configure TLS, secret manager, encrypted backups, database network allowlist, error monitoring, alerting, and a production incident-response process.
- Test Razorpay test mode end-to-end including duplicate and out-of-order webhooks, failed renewals, cancellation, retries and refunds. Reconcile subscription state against Razorpay periodically.
- Apply a formal candidate rights/withdrawal process and document controller/processor responsibilities contractually. Candidate self-attestation is not identity verification.
- Commission a penetration test and Chrome Web Store policy review. Do not claim approval or DPDP certification unless independently obtained.
- Review AI, automated decision and bias risks before introducing any further scoring. This build contains no AI model and no automatic hiring recommendation.

## Important interpretation

ProfileHR's indices measure the amount/recency of supplied profile evidence and observable public activity. Followers, connections, post recency, repository counts, technologies and language labels are not measures of professional competence. The index must never be used as a sole hiring filter, automated rejection criterion or protected-trait proxy.

## Updated brand logo

The ProfileHR logo has been updated to the blue-and-white Profile + GitHub-inspired HR treatment. The updated artwork is installed in:

- `server/public/profilehr-logo.png` — website header and favicon
- `extension/assets/profilehr-logo.png` — extension popup and options page
- `extension/assets/icons/icon16.png`, `icon32.png`, `icon48.png`, `icon128.png` — Chrome toolbar and extension listing icons
- `brand-profilehr-logo.png` — master brand asset

After replacing the extension files, open `chrome://extensions`, click **Reload** on ProfileHR, then close and reopen the popup. If Chrome still shows the previous toolbar icon, remove the old unpacked extension and load the updated `extension/` folder again. For a deployed website, redeploy the updated package and hard-refresh the browser.


## URL quick check (v2.0.1)

The dashboard now includes a no-intake-form URL quick check. It fetches GitHub public metadata through GitHub's REST API and treats the LinkedIn URL as a reference link only. It does not access LinkedIn page content or use LinkedIn APIs. The quick-check result is transient (not saved), consumes one report quota unit, and requires the recruiter to attest to an appropriate lawful basis. See `docs/COMPLIANCE.md` and `docs/API.md`.


## Forgot password (v2.2.0)

The sign-in screen includes a **Forgot password?** flow. Reset tokens are random, stored only as SHA-256 hashes, passed in the URL fragment, expire after 30 minutes, are single-use, and are rate-limited. Production sends the reset link through the SMTP settings in `server/.env`. For local Docker use only, `PASSWORD_RESET_LOCAL_LINK=true` displays the link on the localhost page instead of sending email. The Compose file binds to `127.0.0.1:4000`; do not enable local-link mode on a public deployment. See `docs/PASSWORD_RECOVERY.md`.
