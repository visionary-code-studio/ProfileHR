# API reference

All URLs below are relative to the ProfileHR API origin. JSON requests must use `Content-Type: application/json`. Authenticated routes require `Authorization: Bearer <JWT-or-ph_live_key>`.

## Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/healthz` | Health check |
| GET | `/api/plans` | Public INR monthly plan list |
| POST | `/api/auth/register` | Create recruiter + workspace |
| POST | `/api/auth/login` | Issue 12-hour JWT |
| POST | `/api/auth/forgot-password` | Request a one-time password reset link (generic response; SMTP in production, localhost-only link in development) |
| POST | `/api/auth/reset-password` | Consume a single-use reset token and set a new password |
| GET | `/api/intake/:token` | Read a live intake request's public instructions |
| POST | `/api/intake/:token` | Submit candidate-provided data and affirmative consent |
| POST | `/api/team/register/:token` | Accept a team invitation and create member account |
| POST | `/api/webhooks/razorpay` | Razorpay raw-body HMAC verified webhook |

## Authenticated

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/me` | Current user, workspace, plan and monthly usage |
| POST | `/api/profile-url-analysis` | Transient URL quick check: GitHub public API data + LinkedIn URL reference only; no candidate record saved |
| POST | `/api/extension-keys` | Create one-time `ph_live_` extension key |
| GET | `/api/extension-keys` | List key metadata (never returns raw keys) |
| DELETE | `/api/extension-keys/:id` | Revoke a key |
| POST | `/api/candidate-requests` | Create one-time 14-day candidate consent request |
| POST | `/api/candidate-requests/:id/renew` | Rotate the token for an open request; old link is invalidated |
| GET | `/api/candidate-requests` | List invitation metadata |
| GET | `/api/candidates` | List tenant candidates |
| GET | `/api/candidates/:id` | Read candidate + latest reports |
| POST | `/api/candidates/:id/report` | Generate and store candidate evidence report |
| DELETE | `/api/candidates/:id` | Delete candidate data/reports; retain redacted consent event |
| POST | `/api/extension/github-report` | Extension: report only for a matching consented candidate |
| POST | `/api/billing/checkout` | Create Razorpay monthly subscription and return hosted checkout URL |
| POST | `/api/billing/cancel` | Request cancellation at cycle end |
| POST | `/api/team/invites` | Agency owner/admin invites teammate |
| POST | `/api/account/delete` | Delete workspace after exact confirmation `DELETE WORKSPACE` |

## Candidate intake payload

```json
{
  "name": "Candidate Name",
  "email": "candidate@example.in",
  "headline": "Backend Engineer",
  "location": "Bengaluru, India",
  "about": "Candidate-written summary",
  "experienceText": "Experience and education supplied by candidate",
  "linkedinUrl": "https://www.linkedin.com/in/example/",
  "linkedinFollowers": 850,
  "linkedinConnections": 500,
  "linkedinPostRecency": "WITHIN_90_DAYS",
  "linkedinLastPostAt": "2026-10-12",
  "linkedinSkills": "Node.js, PostgreSQL, TypeScript",
  "githubUsername": "octocat",
  "consent": true
}
```

`linkedinPostRecency` enum: `WITHIN_30_DAYS`, `WITHIN_90_DAYS`, `OLDER_THAN_90_DAYS`, `NONE`, `NOT_SHARED`.

## Extension analysis

`POST /api/extension/github-report` body: `{"username":"octocat"}`. It requires a `ph_live_` key and an existing consented candidate in the same tenant with a matching GitHub username. It does not create candidate records or analyze arbitrary people without a consented submission.

## Report index

The report's `linkedin.index` and `github.index` include `score`, `observed`, `coverage`, and `components`. Missing components are excluded from the denominator. These indices describe profile evidence coverage/activity, not competence, character, employability, job fit or suitability. Do not make decisions solely from the indices.


## URL-based quick check (no candidate intake form)

`POST /api/profile-url-analysis` accepts a recruiter session or a `ph_live_` extension key and this JSON body:

```json
{
  "linkedinUrl": "https://www.linkedin.com/in/example/",
  "githubUrl": "https://github.com/octocat",
  "linkedinData": {
    "activeStatus": "active",
    "postRecency": "WITHIN_30_DAYS",
    "followers": "1200",
    "connections": "500",
    "skills": ["JavaScript", "React"]
  },
  "processingBasisConfirmed": true
}
```

The endpoint validates both URLs, fetches GitHub metadata using the GitHub public REST API, and computes transparent evidence indices. The optional `linkedinData` fields must be entered by the recruiter only when candidate-provided or otherwise authorized; ProfileHR does not fetch LinkedIn content or independently verify these values. LinkedIn active status and post recency are candidate-reported/authorized inputs; followers and connections are context-only; listed skills are not proof of proficiency. GitHub skills evidence is shown only for individual User accounts, not organizations. The endpoint does not access LinkedIn page content, use LinkedIn APIs, scrape, crawl, or use third-party enrichment. The result is transient and not saved to candidate/report tables, but it consumes one report from the monthly quota. The attestation does not itself establish a lawful basis. Recruiters must separately meet applicable privacy and employment obligations. LinkedIn API Content must not be used in employment reports unless LinkedIn expressly permits that use in writing.


## Password recovery

`POST /api/auth/forgot-password` body: `{"email":"recruiter@example.com"}`. The API uses a generic response for non-existent accounts to avoid account enumeration. Reset tokens are stored as SHA-256 hashes, expire after 30 minutes, are single-use, and are rate-limited. In deployed environments, configure SMTP and keep `PASSWORD_RESET_LOCAL_LINK=false`. The local Compose configuration binds only to `127.0.0.1` and enables a development reset URL in the response; never enable that mode on an internet-accessible service.

`POST /api/auth/reset-password` body: `{"token":"<one-time-token>","password":"new password with 10-100 characters"}`. Successful reset consumes the token and invalidates any other unused reset token for the same account.
