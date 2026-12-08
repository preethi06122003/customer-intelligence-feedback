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

## Railway feedback form and API

The Railway web service builds the Vite frontend from `frontend/` and serves
it alongside the Node API in `backend/`. The form posts to `/api/feedback` on
the same origin; no public API URL is required. The optional contact email is
validated and forwarded separately from the feedback text. n8n stores it with
the feedback, sends a receipt acknowledgment, and uses it as the reply-to
address for internal alerts; it is not sent to Groq. Alert recipients remain
fixed in workflow nodes. The API validates the message, applies per-IP rate
limiting, redacts common email/phone patterns from subject and feedback, and
forwards the submission to the authenticated n8n production webhook.
`GET /healthz` is the service health check.

Configure `FRONTEND_ORIGIN`, `N8N_WEBHOOK_URL`, and `N8N_WEBHOOK_TOKEN` on
the Railway web service. `N8N_WEBHOOK_URL` points to the n8n Production URL;
the token must match the n8n Header Auth credential configured on
`Feedback Form Webhook`. Store the Groq API key only in n8n credentials; do
not expose it in browser variables. See
[SETUP_GUIDE.md](./SETUP_GUIDE.md) for deployment steps and all required keys.
