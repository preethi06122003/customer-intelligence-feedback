# API Configuration

## Groq chat completions

- Endpoint: `https://api.groq.com/openai/v1/chat/completions`
- Model: `llama-3.3-70b-versatile`
- Auth: n8n Generic Credential → Header Auth → `Authorization: Bearer <key>`
- Classification: temperature `0`, JSON response mode, maximum 700 tokens.
- Digest: temperature `0.4`, plain HTML response, maximum 700 tokens.

The API key is stored in the n8n credential named `Groq API Key`; do not store
it in workflow JSON. The local evaluator reads `GROQ_API_KEY` from its process
environment. The evaluator makes at most five requests by default; `--all`
opts into the full labeled dataset. `.env.example` contains placeholders only.

The classification prompt is in
[classifier_system_prompt.txt](../prompts/classifier_system_prompt.txt). The
live evaluation retries transient request failures and rate limits with
exponential backoff, caps retry-after waits, limits input bodies to 3000
characters, and waits between samples.

No authenticated API connectivity or model compatibility test was performed
from this environment. Such a request would transmit the user's credential
and data to an external provider.

## Vercel form and Render API

The static Vite frontend is deployed from `frontend/` and reads the public
`VITE_API_BASE_URL` build-time variable. The Render API in `backend/` accepts
`POST /api/feedback`, validates the message, applies per-IP rate limiting,
redacts common email/phone patterns, and forwards it to the authenticated
n8n production webhook. `GET /healthz` is the Render health check.

Configure `FRONTEND_ORIGIN`, `N8N_WEBHOOK_URL`, and `N8N_WEBHOOK_TOKEN` on
Render. `N8N_WEBHOOK_URL` points to the Railway n8n Production URL; the token
must match the n8n Header Auth credential configured on `Feedback Form
Webhook`. Never configure Groq or the webhook token in Vercel; `VITE_`
variables are public browser values. See
[SETUP_GUIDE.md](./SETUP_GUIDE.md) for deployment steps and all required keys.
