# Troubleshooting

## n8n does not start

- Confirm Docker Desktop and Compose are installed and running.
- Ensure `N8N_ENCRYPTION_KEY` is set in the environment file passed to Compose.
- Check `docker compose ... logs -f n8n` and `docker compose ... ps`.
- Do not delete the `n8n_data` volume as a troubleshooting shortcut.

## Credential errors

Re-select Gmail OAuth2, Google Sheets OAuth2, and the Header Auth credential
after importing. Confirm the Groq credential header name is exactly
`Authorization` and its secret value begins with `Bearer `.

## Groq returns 401, 429, or model errors

Check the credential without displaying its value, confirm the model is
available to the account, and respect rate limits. The workflow retries three
times with a two-second delay; the local evaluator uses bounded exponential
backoff. Do not repeatedly run the full live evaluation against the free tier.

## No intake rows or duplicate processing

Confirm the unread email has the `feedback` label and that the trigger query is
correct. The workflow checks the `gmail_message_id` column before processing;
ensure the header is exact. Google Sheets cannot prevent simultaneous duplicate
checks atomically.

## Weekly digest is empty

The digest covers the previous completed Monday-to-Sunday week in
`Asia/Kolkata`. Check `received_timestamp` or `timestamp` values and time zones.
Use **Execute workflow** to test and inspect each node's input/output.

## Import issues

All workflow files pass JSON syntax validation, but no local n8n runtime was
available for an import test. Check the target n8n version's node
compatibility, then map credentials and IDs in the editor.

## Railway feedback form deployment

- The form and API share one Railway web-service origin, so the browser uses
  `/api/feedback` without `VITE_API_BASE_URL`. Verify the frontend build and
  API both deploy from the repository root.
- A `502` means the API could not get a successful response from n8n. Confirm
  `N8N_WEBHOOK_URL` is the active HTTPS Production URL, and the matching
  `X-Feedback-Token` value is configured in the web service and n8n's
  `Feedback Form API Key` credential.
- `/healthz` checks API availability only; it does not verify n8n credentials
  or webhook execution. Inspect Railway web and n8n deployment logs separately.
