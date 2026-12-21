# ProfileHR password recovery (v2.2.0)

## Local Windows / Docker mode

The bundled Compose file sets `PASSWORD_RESET_LOCAL_LINK=true` and binds the web app to `127.0.0.1:4000`. This is intended only for a developer's local machine.

1. Open `http://localhost:4000` and select **Forgot password?**.
2. Enter the email address used by the recruiter account.
3. Select **Open one-time password reset link** on the page.
4. Choose a new password (10–100 characters) and confirm it.
5. Return to sign-in and log in.

The reset link expires after 30 minutes and can be used only once. Request another link if it expires. A generic message is shown for email addresses that do not have an account.

## Reusing the previous v2.1.0 database volume

To preserve an earlier Docker database while using this package:

1. Stop and remove the old containers, without removing volumes. From PowerShell:
   ```powershell
   docker rm -f profilehr_v201-app-1 profilehr_v201-db-1 profilehr-business-app-1 profilehr-business-db-1
   ```
   If one of those containers no longer exists, Docker may print a harmless not-found message for that name.
2. In the extracted v2.2.0 project folder, copy the environment templates:
   ```powershell
   Copy-Item .\.env.example .\.env
   Copy-Item .\server\.env.example .\server\.env
   ```
3. Open the root `.env` and set the existing database volume name:
   ```text
   PROFILEHR_DB_VOLUME=profilehr-business_profilehr_pgdata
   ```
4. Set a private `JWT_SECRET` of at least 32 characters in `server\.env`.
5. Start v2.2.0:
   ```powershell
   docker compose -p profilehr_v22 up --build -d
   ```
6. The app will run Prisma migrations, including the password reset token table, against the reused database volume. Check startup logs before signing in.
7. Use **Forgot password?** on localhost to reset the existing account.

This reuses the original named volume, not a database backup copy. Do not run `docker compose down -v`, `docker volume rm`, or Docker volume prune while recovering data. If you are unsure which volume contains the data you need, stop and take a database backup before proceeding.

## Production SMTP configuration

A deployed service must not expose a reset token in the browser. Set the following server environment variables with your SMTP provider's values:

- `PASSWORD_RESET_LOCAL_LINK=false`
- `SMTP_HOST` — SMTP server hostname
- `SMTP_PORT` — usually `587` for STARTTLS or `465` for implicit TLS
- `SMTP_SECURE` — `false` for STARTTLS on 587, `true` for implicit TLS on 465
- `SMTP_USER` and `SMTP_PASS` — SMTP credentials
- `MAIL_FROM` — verified sender address, for example `ProfileHR <no-reply@example.com>`
- `WEB_ORIGIN` — the public HTTPS origin users should return to

After setting the environment, redeploy/restart the service and test reset delivery to a controlled mailbox. Do not place SMTP credentials in browser code, the extension, source control, or the ZIP. Ensure the sending domain's SPF, DKIM and DMARC configuration is appropriate for your mail provider.

## Security properties and limitations

- Tokens are generated with cryptographic randomness and only the SHA-256 hash is stored.
- Tokens expire after 30 minutes and are single-use. Issuing a new link invalidates prior unused links for that account.
- Passwords must be 10–100 characters and are stored using bcrypt with a cost factor of 12.
- Forgot-password requests are rate-limited. Non-existent accounts receive a generic response.
- The application does not send SMTP test messages during startup; verify mail delivery in a controlled test.
- The local development link mode is not a production email solution. Keep it disabled on any publicly reachable deployment.
