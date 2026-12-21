# Commercial launch checklist

## Product
- [ ] Replace sample operator and support contact details.
- [ ] Add email verification, password reset and MFA for owners.
- [ ] Add candidate correction / withdrawal / deletion self-service or a documented rights request inbox.
- [ ] Decide whether to replace browser Print / Save as PDF with a fully branded server-generated PDF export.
- [ ] Add plan upgrade/downgrade and payment-method management UX.
- [ ] Add a customer-support process and status page.

## Legal / privacy
- [ ] Indian counsel review of DPDP roles, lawful basis, notices, consent copy, rights, retention and processor agreements.
- [ ] Actual privacy policy, terms, refunds, business address and grievance contact published.
- [ ] Customer DPA and acceptable-use policy executed.
- [ ] Chrome Web Store Limited Use disclosure and in-product consent reviewed.
- [ ] Verify employment-law and discrimination risks for each customer's use case.

## Security
- [ ] Production TLS and secure headers verified.
- [ ] Secret manager configured; secrets rotated; no secrets in source control or extension.
- [ ] Database backup and restore drill completed.
- [ ] Tenant-isolation and IDOR tests added and passed.
- [ ] Penetration test and dependency scan completed.
- [ ] Rate-limit, monitoring, alerting and incident response tested.
- [ ] Candidate data expiry cron monitored and deletion tested.

## Billing
- [ ] Razorpay merchant KYC and Subscriptions enabled.
- [ ] Monthly plans match exact INR prices and entitlements.
- [ ] Test Mode checkout, webhook signatures, duplicates, event order, cancellation, pending/halted/renewed cases tested.
- [ ] Production webhook secret and live API keys stored server-side.
- [ ] GST, tax invoices, refund policy and recurring mandate communication reviewed by finance/counsel.
- [ ] Reconciliation and webhook failure alerts implemented.

## Chrome Web Store
- [ ] Exact API origin and extension ID CORS set.
- [ ] Extension has no LinkedIn content script/permission.
- [ ] Candidate-consent prerequisite tested.
- [ ] Privacy policy URL and single-purpose description published.
- [ ] Store listing screenshots / icon / support / privacy disclosures verified.
- [ ] Chrome review approval received before claiming availability.
