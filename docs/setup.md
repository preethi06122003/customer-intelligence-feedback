# Customer Feedback Intelligence Setup

## Credentials

Create these n8n credentials and map them to nodes after import:

1. **Gmail OAuth2** for the intake mailbox and trusted alert recipients.
2. **Google Sheets OAuth2** with edit access to the feedback spreadsheet.
3. **Header Auth**, named **Groq API Key**, with header `Authorization` and
   value `Bearer <your Groq API key>`. Store the key in n8n credentials, not in
   workflow JSON or source control.
4. For the feedback form, **Header Auth**, named **Feedback Form API Key**,
   with header `X-Feedback-Token` and the same random token configured as
   Render's `N8N_WEBHOOK_TOKEN`.

The workflow JSON intentionally omits instance-specific credential IDs.
Select the credentials in the editor after importing.

## Google Sheets

Create the `Log` tab and set its header row to:

```text
feedback_id, gmail_message_id, received_timestamp, processed_timestamp, sender, subject, category, product, severity, sentiment, confidence, summary, recommended_action, assigned_team, manual_review, processing_status, alert_status, processing_latency_ms, error_details, resolution_status
```

Create the `Errors` tab for the error-monitoring workflow with this header row:

```text
timestamp, workflow_name, workflow_id, execution_id, failed_node, error_message, error_stack
```

Replace `YOUR_SHEET_ID` in the imported workflow nodes. The feedback workflow uses the Gmail message ID or web submission UUID in
`gmail_message_id` to skip sequential replays and updates the row after alert
delivery. Google Sheets does not provide an atomic uniqueness constraint;
simultaneous executions can still race and create duplicates.

## Import and configure

See [N8N_IMPORT_GUIDE.md](./N8N_IMPORT_GUIDE.md) for individual and CLI import.
Before activating a production workflow:

1. Configure Gmail, Sheets, and Groq credentials, and the feedback webhook
   Header Auth credential if enabling the Vercel form.
2. Replace the placeholder spreadsheet ID and recipient addresses.
3. Configure each primary workflow's error workflow to the imported
   `Customer Feedback Error Monitoring` workflow.
4. Confirm the Gmail `feedback` label exists. Alert recipients and digest
   accounts must not apply that label to outgoing messages.
5. Test using synthetic data and a non-production mailbox/Sheet before
   activating live intake.
6. Configure a public production webhook URL on the `Feedback Form Webhook`
   node and set its matching token in Render before making the form public.

The classifier uses a manual-review threshold of `0.80`. Its confidence is a
model estimate, not a statistically calibrated probability. Valid feedback is
logged before alert delivery; low-confidence and malformed classifications are
logged for manual review without category alerts. Critical classifications
also alert Engineering and the Support Lead.

## Testing

Run the offline unit tests:

```powershell
python -m unittest discover -s tests -v
```

The live classifier evaluation calls Groq and requires `GROQ_API_KEY` in the
environment. It makes five requests by default; pass `--all` to process the
full labeled dataset. Requests are paced, but do not run it against
production/customer data. This assistant has not called Groq or sent email.

For the weekly digest, use **Execute workflow** in n8n. It reports the previous
completed Monday-to-Sunday calendar week in `Asia/Kolkata`, not a rolling
seven-day window. If that week is empty, the workflow sends a short
no-feedback email without calling Groq.

## Loop prevention

The intake trigger searches for unread messages with the `feedback` label, and
the workflow marks each processed message read after the Sheet write/status
update. Do not apply `feedback` to alerts or digest emails. This avoids
processing outgoing messages as customer submissions.

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for Docker startup, backups, and
PowerShell commands.
