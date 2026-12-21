# Start over on Windows with ProfileHR v2.2.0

This runbook replaces the old application containers and unpacked extension while **preserving the original database volume**. Follow it in order.

## 1. Remove the old containers (not the data)

Open PowerShell and run:

```powershell
docker rm -f profilehr_v201-app-1 profilehr_v201-db-1 profilehr-business-app-1 profilehr-business-db-1
```

This removes the four old containers. It does **not** remove their Docker volumes. The original workspace data is in `profilehr-business_profilehr_pgdata`.

Do not run `docker compose down -v`, `docker volume rm`, or `docker volume prune`.

## 2. Remove the old Chrome extension

1. Open Chrome and go to `chrome://extensions`.
2. Find the old **ProfileHR** unpacked extension.
3. Select **Remove** and confirm.

## 3. Extract v2.2.0

1. Extract `ProfileHR-Business-v2.2.0-complete.zip` to a new folder, such as `C:\ProfileHR-v2.2.0`.
2. Open PowerShell in that folder.
3. Copy the two environment templates:

```powershell
Copy-Item .\.env.example .\.env
Copy-Item .\server\.env.example .\server\.env
```

## 4. Point v2.2.0 at the original data volume

Open the root `.env` file:

```powershell
notepad .\.env
```

Set this exact line:

```text
PROFILEHR_DB_VOLUME=profilehr-business_profilehr_pgdata
```

This is important: it reuses the original database volume that contains the existing recruiter accounts and workspace data. Do not leave the default fresh-volume name if you want the old data to appear.

## 5. Set the local application secret

Open the server environment file:

```powershell
notepad .\server\.env
```

For a localhost-only setup, the included `JWT_SECRET` is sufficient to start. You may replace it with a private random value of at least 32 characters. Do not use the included local value on an internet-accessible deployment.

Do not paste SMTP, Razorpay, GitHub or JWT secrets into chat.

## 6. Start the new application

Run:

```powershell
docker compose -p profilehr_v22 up --build -d
```

The new database container mounts the original volume. The app automatically applies the added password-reset migration. Check the logs:

```powershell
docker compose -p profilehr_v22 logs --tail 60 app
```

Look for `No pending migrations to apply` (or a successful migration of `202611140003_password_reset_tokens`) and `ProfileHR Business listening on port 4000`.

## 7. Reset your existing recruiter password

1. Open `http://localhost:4000`.
2. Select **Sign in** → **Forgot password?**.
3. Enter the existing recruiter email address.
4. Select **Open one-time password reset link**.
5. Set and confirm a new password (10–100 characters).
6. Return to sign-in and use the existing email with the new password.

The localhost reset link is single-use and expires after 30 minutes. The Compose file exposes the service only on `127.0.0.1`; do not change that binding or enable local-link mode on a public deployment.

## 8. Install the new Chrome extension

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose the `extension` folder inside `C:\ProfileHR-v2.2.0`.
5. Sign in to the ProfileHR website, create a new extension key in the dashboard, and enter the workspace URL and key in the extension's settings.

## If you prefer a completely empty workspace

Leave the root `.env` setting as `PROFILEHR_DB_VOLUME=profilehr_v220_pgdata` instead. That starts a fresh database volume. Your previous data volume will remain on the computer but will not be used by this new installation.
