# Setup and Deployment

## Requirements

- Docker Desktop with Docker Compose on Windows.
- Railway for the self-hosted n8n service and its PostgreSQL database.
- A public HTTPS n8n domain for the web form. The local Compose configuration
  binds only to localhost and is not a production webhook endpoint.
- GitHub access plus Vercel and Render accounts connected to the repository.
- Gmail OAuth2, Google Sheets OAuth2, and Groq credentials in n8n.
- The project Sheet ID and approved recipient addresses.

## Deploy the feedback form

The browser app is in `frontend/`, its API is in `backend/`, `render.yaml`
defines the Render service, and the root `Dockerfile` deploys n8n on Railway.
Vercel and Render host only the web app and API; do not deploy n8n as part of
either service.

### 1. Deploy n8n on Railway

1. Create a Railway project from this GitHub repository. Railway detects the
   root `Dockerfile` and uses the pinned n8n image. Keep the service root at
   the repository root and expose target port `5678`.
2. Add a Railway PostgreSQL service named `Postgres`. Set these variables on
   the n8n service; Railway variable references keep database credentials out
   of source control:

   | Variable | Value |
   | --- | --- |
   | `PORT` | `5678` |
   | `N8N_PORT` | `5678` |
   | `N8N_LISTEN_ADDRESS` | `0.0.0.0` |
   | `N8N_PROTOCOL` | `https` |
   | `N8N_HOST` | Your Railway public domain, without `https://` |
   | `WEBHOOK_URL` | `https://<your-railway-domain>/` |
   | `N8N_EDITOR_BASE_URL` | `https://<your-railway-domain>/` |
   | `N8N_PROXY_HOPS` | `1` |
   | `N8N_EXPRESS_TRUST_PROXY` | `true` |
   | `N8N_ENCRYPTION_KEY` | A new persistent random secret (see below) |
   | `DB_TYPE` | `postgresdb` |
   | `DB_POSTGRESDB_HOST` | `${{Postgres.PGHOST}}` |
   | `DB_POSTGRESDB_PORT` | `${{Postgres.PGPORT}}` |
   | `DB_POSTGRESDB_DATABASE` | `${{Postgres.PGDATABASE}}` |
   | `DB_POSTGRESDB_USER` | `${{Postgres.PGUSER}}` |
   | `DB_POSTGRESDB_PASSWORD` | `${{Postgres.PGPASSWORD}}` |
   | `GENERIC_TIMEZONE` | `Asia/Kolkata` |
   | `TZ` | `Asia/Kolkata` |
   | `N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS` | `true` |

   Generate the Railway public domain before setting the three URL/host
   values. If you named the database service something other than `Postgres`,
   replace that prefix in all five database references. Configure Railway's
   health check at `/healthz`.
3. Keep `N8N_ENCRYPTION_KEY` in Railway's secret variables and do not rotate
   it after credentials have been saved. PostgreSQL persists workflows,
   credentials, and execution data. The supplied workflows do not use local
   binary-file storage; add durable storage before introducing workflows that
   depend on files.
4. Open the Railway HTTPS domain, create the n8n owner account, and import
   `workflows/01_customer_feedback_processing.json`. Configure Gmail, Sheets,
   and Groq credentials as described in [setup.md](./setup.md).
5. Create an n8n **Header Auth** credential named `Feedback Form API Key`:
   header name `X-Feedback-Token`, value a separate random secret (see below).
   Select this credential on the `Feedback Form Webhook` node.
6. Configure the spreadsheet ID, sheet columns, and fixed alert recipients.
   Test with synthetic submissions, then activate the workflow. Copy the
   node's **Production URL** for Render; do not use its test URL.

### 2. Deploy the frontend to Vercel

Import the same repository in Vercel, set the project root directory to
`frontend`, and use the Vite defaults (`npm run build`, output `dist`). Deploy
once to establish the final Vercel origin. The form will show a configuration
message until its API URL is set in the next step.

### 3. Deploy the API to Render

Create a Render Blueprint from the repository and apply `render.yaml`, or
create a Node web service manually with root directory `backend`, build
command `npm ci`, start command `npm start`, and health check `/healthz`.
Configure these environment values in the Render dashboard:

| Variable | Value | Secret? |
| --- | --- | --- |
| `N8N_WEBHOOK_URL` | Full production webhook URL copied from n8n | No |
| `N8N_WEBHOOK_TOKEN` | Same random value as the n8n Header Auth credential | **Yes** |
| `FRONTEND_ORIGIN` | Exact Vercel site origin, e.g. `https://feedback.vercel.app` (no path or trailing slash) | No |

Render should build and start the API; verify `https://<render-host>/healthz`
returns `{"status":"ok"}`. The API allows ten submissions per IP per ten
minutes in its in-memory limiter; run one Render instance unless you replace
the limiter with a shared store.

### 4. Connect and redeploy the frontend

| Variable | Value | Secret? |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Render API origin, e.g. `https://customer-feedback-api.onrender.com` (no trailing slash) | No; it is embedded in public browser code |

Set the variable in Vercel and redeploy. If using a custom domain, use that
exact HTTPS origin as Render's `FRONTEND_ORIGIN`, and redeploy the API if it
changes.

### Keys and credentials to create

- **Groq API key**: create one in Groq Console and save it only in the n8n
  Header Auth credential `Groq API Key` (`Authorization: Bearer <key>`).
  Never put it in Vercel, Render, `.env.example`, or frontend code.
- **Feedback webhook token**: generate a separate, random 32-byte secret and
  set the same value in the n8n `Feedback Form API Key` credential and Render
  `N8N_WEBHOOK_TOKEN`. Do not expose it to Vercel or the browser.
- **n8n encryption key**: required for the Railway n8n service. Set a random
  key once in Railway's secret variables and preserve it for the life of the
  n8n database. The local Compose setup also uses `N8N_ENCRYPTION_KEY`; losing
  or changing it can make saved credentials undecryptable. It is not a Render
  API or Vercel key.
- **Gmail OAuth2 and Google Sheets OAuth2**: create/configure these in n8n
  using the Google account authorized for your mailbox and Sheet. For
  self-managed Google OAuth, enable the Gmail API and Google Sheets API in
  Google Cloud, create an OAuth client ID/secret, and register the redirect
  URI shown by n8n. Enter those values only in n8n's credential UI; never add
  OAuth client secrets to Vercel or frontend code.
- **Not secrets**: `FRONTEND_ORIGIN`, `N8N_WEBHOOK_URL`, and `VITE_API_BASE_URL`
  are deployment configuration. `VITE_API_BASE_URL` is public by design.

Generate a secret in PowerShell without pasting it into chat or source:

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Generate different values for `N8N_WEBHOOK_TOKEN` and `N8N_ENCRYPTION_KEY`.
Store the webhook token in Render and the matching n8n credential; store the
encryption key in Railway's secret variables. Never put actual values in a
committed file. `.env.example` lists variable names and placeholders only.

The API redacts common email addresses and phone numbers in the subject and
feedback before forwarding them. The n8n workflow repeats redaction and
truncates the model input. The public form has a honeypot and API rate limit,
but is not an authenticated user portal; add CAPTCHA or a shared rate-limit
store if abuse or multiple API instances become a concern.

The Compose file pins n8n to `3.4.4` and keeps the existing `n8n_data` named
volume. Set a persistent, private `N8N_ENCRYPTION_KEY` before starting the
instance; losing it prevents decrypting saved n8n credentials. Preserve any
existing `.github/.env` entries and add the key locally. Do not paste it into
chat, workflow JSON, or source control.

## PowerShell commands

From the project directory:

```powershell
$env:N8N_ENCRYPTION_KEY = "your-long-random-encryption-key"
docker compose --env-file .github\.env -f .github\docker-compose.yml up -d
docker compose --env-file .github\.env -f .github\docker-compose.yml ps
docker compose --env-file .github\.env -f .github\docker-compose.yml logs -f n8n
docker compose --env-file .github\.env -f .github\docker-compose.yml down
```

Store the encryption key in an approved local secret manager or the ignored
local environment file instead of a reusable shell profile. The example
assignment above is only a placeholder. `down` does not remove `n8n_data`;
never use `down -v` unless you explicitly intend to delete persistent n8n data.

The n8n editor is bound to `127.0.0.1:5678`. Create the owner account on first
launch and configure least-privilege OAuth credentials there.

## Backup

Export workflow definitions before changes:

```powershell
New-Item -ItemType Directory -Force .\backups | Out-Null
docker exec -u node n8n n8n export:workflow --all --output=/tmp/workflows-backup.json
docker cp n8n:/tmp/workflows-backup.json .\backups\workflows-backup.json
```

Keep backups private. Do not use `--decrypted` for credentials. A full restore
also needs the persistent n8n data volume and the same encryption key; follow
the official n8n backup/restore procedure before making database or volume
changes.

The local environment did not have Docker installed, so Compose startup and
health-check execution remain unverified.
