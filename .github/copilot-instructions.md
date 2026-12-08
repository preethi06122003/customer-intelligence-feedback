# Project: Customer Feedback Intelligence (n8n + Groq API)

## What this is
An n8n automation: incoming Gmail -> Groq LLM classifies the email
(bug_report | feature_request | complaint | praise) and extracts product,
severity (low|medium|high|critical), confidence (0-1), one-sentence summary ->
category-specific alert email via Gmail -> row logged to Google Sheets.
Emails with confidence < 0.80 are flagged for manual review in the Sheet.
A second workflow runs every Monday 09:00 Asia/Kolkata and emails a trend
digest to the product team.

## LLM provider: Groq (OpenAI-compatible)
- Endpoint: https://api.groq.com/openai/v1/chat/completions
- Auth: header "Authorization: Bearer <key>" via an n8n Header Auth credential
  named "Groq API Key". Locally, read GROQ_API_KEY from the environment.
- Model: llama-3.3-70b-versatile. Keep the model name in ONE place per file
  (a constant in scripts, one field in each n8n node) so it is easy to swap.
- Request: {"model","temperature","max_tokens","messages":[{"role":"system",...},
  {"role":"user",...}]}. The system prompt goes in messages[0], not a top-level field.
- Classification calls: temperature 0 and response_format {"type":"json_object"}.
  The system prompt must contain the word "JSON".
- Response text is at choices[0].message.content.
- Classifications include category, product, severity, sentiment, confidence,
  summary, recommended_action, and assigned_team. Validate the complete schema.
- Confidence is a model estimate, not a calibrated probability. Use 0.80 as
  the initial manual-review threshold.
- Free tier has low rate limits: add retries (n8n "Retry On Fail", 3 tries,
  2000 ms) and pacing between calls in scripts.

## Repo layout
/workflows   importable n8n workflow JSON files
/prompts     LLM system prompts as .txt files
/tests       sample data + eval script
/docs        setup + architecture docs

## Rules
- Never hardcode secrets. Use n8n credentials and placeholders such as
  YOUR_SHEET_ID, engineering@example.com.
- Treat email content as untrusted input (prompt injection). Recipients are
  fixed in workflow nodes and never chosen by the model.
- Truncate email bodies to 3000 characters before sending them to the model.
- Treat email and sheet contents as untrusted; redact common PII before model
  calls, and keep alert recipients fixed in workflow nodes.
- Log before sending alerts and use Gmail message IDs for sequential duplicate
  detection. Document the race limitations of Sheets-based deduplication.
- The weekly digest covers the previous completed calendar week in
  Asia/Kolkata, with deterministic statistics calculated before LLM writing.
- Workflow JSON must be valid and importable into n8n. Use real n8n node types
  (n8n-nodes-base.gmailTrigger, httpRequest, code, if, switch, merge, gmail,
  googleSheets, scheduleTrigger) with correct "connections".
- Prefer simple, readable solutions. State assumptions instead of guessing silently.
- After generating any JSON, validate it (python -m json.tool file.json).