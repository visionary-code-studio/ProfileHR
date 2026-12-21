# Razorpay subscription integration

## Product plans

| Plan key | Display name | Amount per month | Reports per UTC month | Seats |
|---|---|---:|---:|---:|
| `starter` | Starter | ₹499 | 100 | 1 |
| `pro` | Recruiter Pro | ₹1,499 | 500 | 1 |
| `agency` | Agency | ₹4,999 | 2,000 | 5 |

Free tier: ₹0, 10 reports, 1 seat. Prices are launch assumptions; verify GST treatment and Razorpay fees before marketing them as final tax-inclusive prices.

## Create plans

Use Razorpay Test Mode first. Run `node scripts/create-razorpay-plans.js` inside `server/` after setting test `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. The script creates monthly interval-1 plans with INR amount in paise and prints plan IDs. It is not idempotent: each run creates new plans. Save the three IDs in the server secret store.

The backend calls `POST /v1/subscriptions` with the plan ID, `quantity: 1`, `customer_notify: true`, `total_count: 120`, and workspace/plan notes. The hosted `short_url` is returned to the logged-in workspace owner. Access remains free until a verified `subscription.activated` or `subscription.charged` webhook is processed.

## Webhook configuration

Set dashboard webhook URL to `https://YOUR_DOMAIN/api/webhooks/razorpay`. Configure a webhook secret separate from API credentials. Subscribe to subscription lifecycle events:

- `subscription.authenticated`
- `subscription.activated`
- `subscription.charged`
- `subscription.pending`
- `subscription.halted`
- `subscription.cancelled`
- `subscription.paused`
- `subscription.resumed`
- `subscription.completed`

The endpoint:

1. Captures the original request bytes before JSON parsing.
2. Verifies `X-Razorpay-Signature` with HMAC-SHA256 and the webhook secret.
3. Uses `x-razorpay-event-id` to deduplicate; a SHA-256 digest is a fallback if the header is absent.
4. Stores the event and guarded subscription update in one database transaction.
5. Applies event timestamp ordering, preventing stale state changes from reversing a newer webhook.

## Test plan before live mode

- Correct signature → HTTP 200, event saved, expected state updated.
- Incorrect signature / malformed body → rejected, no subscription change.
- Same event ID delivered twice → second delivery acknowledged as duplicate and no repeated business effect.
- Active event followed by an older authenticated event → remains active.
- Cancellation followed by an older activation → remains cancelled.
- Successful first authorisation → activation event grants plan access.
- Failed renewal → pending/halted event removes paid entitlement when applicable.
- Renewal success / resumed event → active entitlement restored.
- User closes hosted checkout → paid plan is not activated.
- Cancellation request → scheduled via `cancel_at_cycle_end: true`; provider webhook remains authoritative.
- Database unavailable → webhook should return 5xx so provider can retry; monitor delivery logs.

Razorpay documents raw-body HMAC verification, duplicate event IDs and possible out-of-order delivery. Production should also add periodic reconciliation against Razorpay's subscription-fetch API and an operational alert for stuck webhook events.

## Important gaps

- The app stores only the subscription entity and cycle dates, not invoices, tax invoices, refunds or charge-by-charge ledger rows.
- No customer portal for card/mandate updates is implemented.
- No automatic plan change/proration workflow is implemented.
- No live credentials or actual plan IDs are included in this source bundle.
- The `total_count` of 120 is finite (120 monthly charges). Watch completion and renew before the last allowed cycle.
