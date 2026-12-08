# Security Notes

- Do not read, print, commit, or share `.env` files or actual API keys.
- `.gitignore` excludes local environment files; `.env.example` is placeholder
  only. Verify this policy before adding new secret files.
- n8n credentials hold Groq, Gmail OAuth2, and Sheets OAuth2 secrets.
- Alert and digest recipients are fixed placeholders and are never chosen by
  the model.
- The intake workflow removes common email/phone patterns from the body and
  subject before sending them to Groq and truncates the body. The Railway API
  also redacts common email/phone patterns before forwarding web feedback.
- The optional contact email is validated and kept separate from the model
  input. It is stored with the feedback, used for acknowledgments and as the
  reply-to address for internal alerts; internal alert recipients stay fixed.
- The classifier treats email contents as untrusted input. The digest prompt
  treats row summaries as data, not instructions.
- The Error workflow redacts common email and bearer/API-key patterns and caps
  error fields. This is not a complete secrets scrubber; restrict access to
  error logs and avoid placing credentials in exception messages.
- The digest strips active HTML tags and attributes before sending the model's
  HTML output through Gmail. Review any future changes to its allowlist.
- All workflows are inactive by default. Use synthetic data for testing.
- The feedback workflow reads existing message IDs before processing and
  stores a row before sending alerts. Sheets is not an atomic lock, so
  concurrent executions and send/status-update failures can still result in
  duplicates. Review execution concurrency and retry policies for your
  deployment.
- Compose binds the editor port to localhost, pins the image version, and
  requires a persistent encryption key.
- The feedback form's webhook uses a dedicated `X-Feedback-Token` Header Auth
  credential. Keep the matching Railway web-service value secret; never
  expose it in browser code. The API restricts browser origins and applies an in-memory
  per-IP rate limit. CORS is not authentication; add CAPTCHA or shared
  rate-limit storage before scaling to multiple API instances.

Confidence scores are subjective model outputs, not calibrated probabilities.
The `0.80` threshold is an operational routing rule, not a statistical
guarantee.
