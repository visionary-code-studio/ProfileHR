# Architecture & trust boundaries

## Trust boundaries

1. **Candidate browser → intake page:** the candidate enters information on a ProfileHR page served over HTTPS. A high-entropy, one-time token identifies the request. Only a candidate with that link can submit; the form requires an affirmative consent checkbox and records timestamp, consent notice version and statement text. Candidate self-attestation is not identity verification.
2. **Recruiter browser → API:** authenticated with a short-lived JWT session. All candidate and report API queries are tenant-scoped by `organizationId` derived from the authenticated account, never from a client-supplied tenant ID.
3. **Chrome extension → API:** authenticated with a revocable `ph_live_` key. Only the configured ProfileHR origin is requested via optional host permission. The extension reads the active tab URL after the user clicks the extension action, and only accepts public GitHub profile URLs.
4. **API → GitHub:** server-side requests to `api.github.com` for the candidate-supplied username. No private repositories are fetched. The repository sample is capped at 100.
5. **API → Razorpay:** API credentials remain server-side. Billing activation is driven by verified webhooks. The webhook route verifies HMAC-SHA256 over the raw HTTP request bytes before parsing JSON.
6. **API → PostgreSQL:** Prisma access layer. Candidate records, consent requests, usage counters, subscriptions, reports and extension keys are tenant-scoped.

## Data flow

```mermaid
flowchart TD
  Recruiter[Recruiter] --> Portal[ProfileHR Portal]
  Portal --> Request[One-time candidate request]
  Request --> Candidate[Candidate submits profile + consent]
  Candidate --> DB[(PostgreSQL)]
  DB --> Report[Evidence report generator]
  Report --> GH[GitHub public REST API]
  GH --> Report
  Report --> DB
  Extension[Chrome extension] --> API[ProfileHR API]
  Portal --> API
  API --> DB
  API <--> Razorpay[Razorpay Subscriptions]
  Razorpay --> Webhook[Verified webhook endpoint]
  Webhook --> DB
```

## Tenant isolation

Each user belongs to an organisation. The `authenticate` middleware resolves the organisation from the signed session/API key. Candidate, report, invitation, API-key and team endpoints then filter by that organisation. Never accept a tenant ID from a browser request as authority. When introducing background jobs, always carry the owning organization ID from the source database row.

## Authentication and secrets

- User password: bcrypt cost 12.
- Portal session: JWT, 12-hour expiration; stored in browser localStorage in this initial reference implementation. Production hardening should consider rotating refresh sessions in HttpOnly/Secure/SameSite cookies and MFA.
- Extension key: cryptographically random 256-bit token; store only SHA-256 hash; shown once and revocable.
- API keys, JWT secret, database URL and Razorpay secrets are environment variables only.
- Do not log passwords, candidate payloads, API keys, payment payload secrets or consent URLs.

## Subscription state

Paid plan limits are loaded from the server plan table. Report quotas are per organisation per UTC calendar month. Razorpay webhooks are verified over the raw body, deduplicated with the event ID (or payload digest fallback), and applied in one database transaction. `lastWebhookAt` guards against stale out-of-order state updates. Terminal `CANCELLED`/`COMPLETED` states cannot be reopened by a delayed active event.

## Known boundaries / not yet implemented

- Email verification, password reset, MFA, candidate email OTP, support-ticketing, invoices UI and a formal DSAR portal are not implemented.
- No LinkedIn API integration or LinkedIn page reader exists. To add a LinkedIn API, first obtain LinkedIn's written developer approval and review its current API agreement and restrictions. Do not substitute another scraper.
- No AI service is called; summaries are deterministic/extractive. A future AI provider must be opt-in, privacy-reviewed and disclosed before data is sent.
- No job-fit recommendation, automatic ranking or automated accept/reject action exists.
