# Setup and Deployment

## Requirements

- Railway account connected to this GitHub repository.
- A Railway PostgreSQL service and public HTTPS domains for the n8n and web
  services.
- Gmail OAuth2, Google Sheets OAuth2, and Groq credentials in n8n.
- The project Sheet ID and approved recipient addresses.
- Docker Desktop with Docker Compose only for local n8n development.

## Deploy the feedback form

The browser app is in `frontend/`, its API is in `backend/`, and root npm
workspaces build them into a single Railway web service. A separate n8n
service and PostgreSQL service complete the Railway deployment.

### 1. Configure Railway services

The Railway project contains three services:

- **Postgres**: the Railway-managed PostgreSQL template, with its persistent
  volume enabled.
- **n8n**: image `ghcr.io/n8n-io/n8n:3.4.4`, target port `5678`, persistent
  volume mounted at `/home/node/.n8n`, with `RAILWAY_RUN_UID=0` so it can
  write to Railway's root-owned volume.
- **customer-feedback-api**: GitHub repo `preethi06122003/customer-intelligence-feedback`,
  root directory `/`, Railpack builder, build command `npm run build`, start
  command `npm start`, health check `/healthz`.

For a new project, connect all repo-backed services to the `main` branch.
Configure these variables on the **n8n** service:

| Variable | Value |
| --- | --- |
| `PORT` | `5678` |
| `N8N_PORT` | `5678` |
| `N8N_LISTEN_ADDRESS` | `0.0.0.0` |
| `N8N_PROTOCOL` | `https` |
| `N8N_HOST` | Your Railway n8n public domain, without `https://` |
| `WEBHOOK_URL` | `https://<your-n8n-domain>/` |
| `N8N_EDITOR_BASE_URL` | `https://<your-n8n-domain>/` |
| `N8N_PROXY_HOPS` | `1` |
| `N8N_EXPRESS_TRUST_PROXY` | `true` |
| `N8N_ENCRYPTION_KEY` | A persistent random secret (see below) |
| `DB_TYPE` | `postgresdb` |
| `DB_POSTGRESDB_HOST` | `${{Postgres.PGHOST}}` |
| `DB_POSTGRESDB_PORT` | `${{Postgres.PGPORT}}` |
| `DB_POSTGRESDB_DATABASE` | `${{Postgres.PGDATABASE}}` |
| `DB_POSTGRESDB_USER` | `${{Postgres.PGUSER}}` |
| `DB_POSTGRESDB_PASSWORD` | `${{Postgres.PGPASSWORD}}` |
| `GENERIC_TIMEZONE` | `Asia/Kolkata` |
| `TZ` | `Asia/Kolkata` |
| `N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS` | `true` |
| `RAILWAY_RUN_UID` | `0` |

`Postgres` references are Railway service variables; change the service
namespace in each reference if you name the database service differently.
Create Railway public domains for the n8n and web services, and set each
service's target port (`5678` and Railway's injected `PORT`, respectively).
Set the n8n URL/host variables to the n8n domain.

### 2. Configure the web service

Set these variables on the `customer-feedback-api` service:

| Variable | Value | Secret? |
| --- | --- | --- |
| `N8N_WEBHOOK_URL` | `https://<your-n8n-domain>/webhook/feedback-intake` | No |
| `N8N_WEBHOOK_TOKEN` | Random token matching n8n's Header Auth credential | **Yes** |
| `FRONTEND_ORIGIN` | Exact web service origin, e.g. `https://customer-feedback-api-production.up.railway.app` | No |

The form calls `/api/feedback` on the same origin; no public frontend API URL
is needed. The API allows ten submissions per IP per ten minutes in its
in-memory limiter; keep one replica unless you replace it with a shared store.
The optional contact-email field uses the configured Gmail credential for a
receipt acknowledgment and for internal-alert reply-to; it is not included in
the Groq classification request. Gmail retries three times, and the configured
error workflow records exhausted failures.

### 3. Import and activate n8n workflows

Open the Railway n8n HTTPS domain, create the owner account, and import
`workflows/01_customer_feedback_processing.json`. Configure Gmail, Sheets,
and Groq credentials as described in [setup.md](./setup.md). Configure the
sheet ID and approved fixed recipients, test with synthetic submissions, and
activate the workflow. Use the n8n webhook's **Production URL**, not its test
URL.

### Keys and credentials to create

- **Groq API key**: create one in Groq Console and save it only in the n8n
  Header Auth credential `Groq API Key` (`Authorization: Bearer <key>`).
  Never put it in the web service environment, `.env.example`, or frontend
  code.
- **Feedback webhook token**: generate a separate, random 32-byte secret and
  set the same value in the n8n `Feedback Form API Key` credential and Railway
  `N8N_WEBHOOK_TOKEN` on the web service. Do not expose it to browser code.
- **n8n encryption key**: required for the Railway n8n service. Set a random
  key once in Railway's secret variables and preserve it for the life of the
  n8n database. The local Compose setup also uses `N8N_ENCRYPTION_KEY`; losing
  or changing it can make saved credentials undecryptable. This is not the
  feedback webhook token.
- **Gmail OAuth2 and Google Sheets OAuth2**: create/configure these in n8n
  using the Google account authorized for your mailbox and Sheet. For
  self-managed Google OAuth, enable the Gmail API and Google Sheets API in
  Google Cloud, create an OAuth client ID/secret, and register the redirect
  URI shown by n8n. Enter those values only in n8n's credential UI; never add
  OAuth client secrets to Vercel or frontend code.
- **Not secrets**: `FRONTEND_ORIGIN` and `N8N_WEBHOOK_URL` are deployment
  configuration. `VITE_API_BASE_URL` is unused for the combined deployment.
- **Database credentials**: Railway generates these for Postgres. Reference
  them from n8n using Railway variables rather than copying passwords into
  files.

Generate a secret in PowerShell without pasting it into chat or source:

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Generate different values for `N8N_WEBHOOK_TOKEN` and `N8N_ENCRYPTION_KEY`.
Store the webhook token and encryption key in Railway's secret variables and
the matching webhook token in n8n's credential store. Never put actual values
in a committed file. `.env.example` lists variable names and placeholders
only.

The API redacts common email addresses and phone numbers in the subject and
feedback before forwarding them. The n8n workflow repeats redaction and
truncates the model input. The public form has a honeypot and API rate limit,
but is not an authenticated user portal; add CAPTCHA or a shared rate-limit
store if abuse or multiple API instances become a concern.

For local development, the Compose file pins n8n to `3.4.4` and keeps the
existing `n8n_data` named volume. Set a persistent, private
`N8N_ENCRYPTION_KEY` before starting the instance; losing it prevents
decrypting saved n8n credentials. Preserve any existing `.github/.env`
entries and add the key locally. Do not paste it into chat, workflow JSON, or
source control.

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

The Railway deployment is separate from the local Compose setup; Compose
startup and health-check behavior should be tested locally before relying on
it for recovery.
