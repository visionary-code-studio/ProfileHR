# Deployment runbook

## Recommended topology

- **Web + API:** one Node.js service (serves `/` and `/api/*`).
- **Database:** managed PostgreSQL with daily backups and point-in-time recovery where available.
- **Scheduled task:** daily `npm run retention:prune` from `server/`.
- **Domain:** HTTPS domain such as `app.yourcompany.in`.
- **Payment:** Razorpay live credentials only after end-to-end test-mode verification.

## Render blueprint

1. Push this repository to a private GitHub repository.
2. In Render, create a Blueprint from the repository and review `render.yaml`.
3. Confirm Singapore region (or select an available region appropriate to your data residency obligations). The blueprint provisions a PostgreSQL database, Node API/web service and daily retention cron.
4. Add the missing secret environment values in Render: SMTP host/user/password/from address for password resets, Razorpay credentials/plan IDs, webhook secret, extension ID (after the extension is published), and optional GitHub API token. Keep `PASSWORD_RESET_LOCAL_LINK=false`. To enable optional repository AI, follow [Gemini setup](GEMINI_SETUP.md).
5. Change `WEB_ORIGIN` in the service to the actual custom HTTPS domain. Add that domain and DNS/TLS in Render.
6. Confirm `/api/healthz` returns `{"ok":true,...}`.
7. Back up the existing database, review and apply all checked-in Prisma migrations in staging, then apply them in production. Verify the migration ran by registering a test workspace and checking its tenant records.
8. Configure Razorpay Test Mode webhook URL to `https://YOUR_DOMAIN/api/webhooks/razorpay` and test all event paths.
9. Deploy the retention job and inspect its output after a dry-run in a staging database.
10. Only after legal, security and billing sign-off, switch Razorpay to live credentials and publish the extension.

`render.yaml` uses illustrative resource names and a Singapore region. Plan/region availability and pricing change; confirm current options in Render before launch.

## Docker Compose local run

```bash
Copy-Item .\.env.example .\.env
Copy-Item .\server\.env.example .\server\.env
# Set JWT_SECRET to a random 48+ byte secret in server/.env.
docker compose -p profilehr_v22 up --build -d
```

Compose publishes the app only on `127.0.0.1:4000`. `server/.env` and the root `.env` are intentionally ignored by Git. The root `.env` controls the named database volume via `PROFILEHR_DB_VOLUME`. The default is a fresh volume; setting it to an existing named volume reuses that database. The Compose file uses a local-only sample password and local reset-link mode; never expose it publicly. For production, use secrets and managed PostgreSQL, SMTP delivery, and keep `PASSWORD_RESET_LOCAL_LINK=false`.

## Chrome extension local test

1. Deploy API or run local Docker Compose.
2. In Chrome open `chrome://extensions` → Developer mode → Load unpacked → select `extension/`.
3. Copy the extension ID from Chrome, set `CHROME_EXTENSION_ID` in `server/.env`, and restart the API so CORS permits that extension origin.
4. Sign in to the workspace, create a key, then open the extension Settings.
5. Set `http://localhost:4000`, paste the key, and grant the localhost origin permission.
6. Open a public GitHub profile and a repository root; confirm each shows only its matching analysis action and saves a separate report.
7. Open a LinkedIn member URL; confirm no page content is extracted, enter authorised candidate-provided information or use an intake link, and save a LinkedIn-only report.
8. Open an unrelated URL and confirm analysis is unavailable. Revoke the extension key and confirm it can no longer access reports.

## Chrome Web Store submission

Before upload:
- Confirm extension name/description are truthful.
- Do not declare LinkedIn scraping; this build deliberately has no LinkedIn permission or content script.
- Publish a working privacy policy and data-use disclosure before users install.
- Set the exact extension ID in `CHROME_EXTENSION_ID` and verify CORS.
- Replace `support@profilehr.in` / sample domain references with the operator's actual details.
- Request only needed optional API origin access, describe why it is needed, and check final manifest permissions.
- Create store screenshots and a clean listing. Do not claim Chrome Web Store approval before it is granted.

## Database operations

- Run migrations with `npx prisma migrate deploy` during deployment, not `prisma db push` in production.
- Back up Postgres daily; test restore into a separate instance.
- Retention cron removes candidate profiles and reports after their retention deadline and redacts direct identifiers from minimal consent events. Expired unused consent requests are deleted after 30 days.
- Candidate deletion removes the candidate row and reports immediately while retaining a redacted consent event with its statement version/time.
- Establish an access review and key-rotation routine for API keys and Razorpay credentials.
