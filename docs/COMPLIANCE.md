# Compliance and data protection design notes

This document describes product engineering controls. It is not legal advice, a compliance certification or a determination of controller/data fiduciary roles.

## LinkedIn

The old prototype's LinkedIn content script has been removed. This build contains no `linkedin.com` host permission and no LinkedIn content script. The web app accepts candidate-supplied details in a form hosted by ProfileHR; it does not navigate, scrape, copy or automate LinkedIn. It does not use LinkedIn cookies, sessions, passwords or access tokens.

LinkedIn's Help guidance says third-party software/browser extensions that scrape or copy profiles, modify its site or automate activity are prohibited. LinkedIn's API terms are narrower than ordinary profile visibility: they restrict storing another member's Profile Data absent legally valid member consent where required, require member-facing disclosures/consent for API access, and prohibit use of API Content as input to reports or decisions about employment unless LinkedIn separately permits it in writing. Do not treat ordinary API access or candidate consent alone as a waiver of those platform restrictions. Do not add an API or other data path until LinkedIn has expressly approved the exact recruiting/reporting use in writing.


## URL-based quick check (added in v2.0.1)

- Recruiters may enter a LinkedIn member URL and a GitHub user URL in the dashboard without creating a candidate intake form.
- The server validates both URL formats. It requests GitHub profile/repository metadata only from GitHub's documented public REST API.
- The LinkedIn URL is a reference link only. The server does not request LinkedIn, parse page HTML, use search-engine caches, use third-party enrichment/brokers, access cookies, or invoke LinkedIn APIs. No LinkedIn profile fields are inferred from the URL.
- Quick-check output is returned in the authenticated response and is not written to the candidate/report database. The report marks LinkedIn as not accessed and labels the GitHub source. A report quota unit is consumed.
- The recruiter must attest that they have an appropriate lawful basis and authority and will provide required notices. This checkbox is an operational safeguard, not proof of a lawful basis or legal advice. Customers must obtain counsel's assessment of applicable privacy, employment and platform terms before use.
- To include LinkedIn details in a saved report, use the existing candidate-submitted workflow. For an API integration, obtain LinkedIn's written permission for this specific employment-report use first; standard API access is not sufficient.

## Candidate-submitted intake

- A recruiter generates a high-entropy, one-time request link with a 14-day expiry.
- Candidate sees recruiting organisation name, fields requested, privacy notice and consent checkbox.
- Candidate submits profile details themselves; no LinkedIn page is accessed.
- Candidate submission is bound to a consent request; the server stores time, notice version and statement snapshot.
- Candidate can omit optional fields. Missing fields are not scored as negative evidence; they are excluded from the denominator.
- Candidate can contact the inviting organisation for correction/deletion. A self-service candidate rights portal and withdrawal workflow should be added before broad launch.
- Candidate email is not verified in this version; link possession and a self-attestation checkbox do not prove civil identity.

## Data protection controls implemented

- Data minimisation: only submitted fields and the optional public GitHub username are collected.
- Purpose framing: profile summary for the inviting recruitment organisation; no data resale/advertising or AI provider processing.
- Workspace isolation via `organizationId` derived from server-side authentication.
- Passwords are bcrypt-hashed; extension keys are random and SHA-256 hashed at rest.
- HTTPS is required in production, with an exact optional host-permission request for the API origin in Chrome.
- Candidate retention defaults to 180 days, configurable 30–365. Daily cleanup deletes profile/report records and redacts direct identifiers from the consent request; expired unused requests are deleted after a further 30 days.
- Deletion and workspace deletion APIs exist.
- Razorpay processes payment credentials; ProfileHR keeps subscription identifiers/state, not card/UPI secrets.
- Rate limits on authentication, public intake and API routes.

## India / DPDP Act implementation schedule

The Digital Personal Data Protection Act, 2023 and Digital Personal Data Protection Rules, 2025 were notified with phased commencement. The Government Gazette notification dated 13 November 2025 specifies an initial set effective immediately, a second set one year later, and most substantive processing/notice/rights provisions eighteen months later. Counted from that publication date, the later dates are 13 November 2026 and 13 May 2027. Check the actual Gazette notifications, latest amendments and commencement status with counsel before production. This engineering design is being prepared ahead of the main scheduled date; it does not imply all sections are already operative on the same date.

## Required before commercial launch

1. Indian privacy counsel must determine the Data Fiduciary / processor roles for ProfileHR and each recruiting organisation and prepare a DPA where appropriate.
2. Review notice requirements, valid consent, withdrawal, grievance/redressal, retention, child data, processor contracts, security safeguards and breach notification.
3. Publish actual operator identity, registered address, grievance contact, contact email, support hours and retention schedules.
4. Provide a candidate-facing access/correction/withdrawal/deletion workflow and defined response SLA.
5. Confirm cloud, database, backup, log, email and monitoring data regions and subprocessors; disclose them accurately.
6. Review employment, anti-discrimination, equal opportunity, recordkeeping and other labour laws relevant to the customer/role.
7. Add a written ban on solely automated hiring/rejection use in customer contract and product UI.
8. Conduct a privacy impact/security assessment and penetration test before production launch.

## Scoring use restrictions

The index is a descriptive profile evidence/activity indicator. LinkedIn input is candidate-supplied. GitHub data is sampled public metadata. Follower counts, connection counts, post frequency, repository count, languages and topics are not validated measures of skill, character, work quality, employability or job fit. Customers must not use the score alone or as a proxy for protected characteristics or to automatically shortlist/reject candidates.


## Chrome extension URL workflow (v2.1.0)

The extension may read the active tab URL through Chrome's user-invoked active-tab capability to identify a LinkedIn member URL. It does not request LinkedIn host permissions, inject a content script, inspect page DOM, read page text, scrape, crawl, proxy, or automate LinkedIn. The recruiter enters the matching GitHub profile URL and may enter LinkedIn activity, post recency, follower/connection counts and skills only when those details were supplied by the candidate or obtained from a source the recruiter is authorized to use. The interface labels these as recruiter-entered and unverified.

GitHub public metadata is retrieved server-side using GitHub's documented public REST API. Public repository counts, language metadata and topics are descriptive signals, not proof of proficiency or code quality. Follower and connection counts are context-only. The indices show observed evidence and coverage; they are not candidate rankings, job-fit scores, hiring recommendations, or automated rejection criteria. Quick-check reports are transient and not saved as candidate records. Workspace candidate records and saved reports continue to use the candidate intake and consent workflow.

A lawful-basis checkbox is an operational reminder, not legal advice or proof of consent. Deployers must independently determine and document an appropriate lawful basis, provide required notices, minimize data, honor rights and retention obligations, and obtain legal review for the jurisdictions and use cases in which they operate. LinkedIn API content must not be used in employment reports unless LinkedIn expressly permits that purpose in writing.


## Account password recovery (v2.2.0)

ProfileHR creates one-time password-reset tokens, stores only their SHA-256 hashes, expires them after 30 minutes, consumes them once, and applies rate limits. Production operators must configure and verify SMTP delivery. The local development reset-link mode must remain disabled on public deployments; the included Docker Compose configuration binds to localhost only.
