# n8n Workflow Import

The project has four standalone workflow files under `workflows/` and a
root-level `workflows.json` collection. The collection is a JSON array, a
format accepted by the current n8n Server CLI import implementation. A local
n8n CLI was unavailable for an actual import test; the installed target
version may differ.

## Visual editor

Import each file separately using **Workflows → Import from File**:

1. `workflows/01_customer_feedback_processing.json`
2. `workflows/02_weekly_intelligence_digest.json`
3. `workflows/03_error_monitoring.json`
4. `workflows/04_manual_testing.json`

After import, map credentials, replace placeholders, and configure the two
production workflows to use the imported Error Monitoring workflow in workflow
settings. Save and test before activation. All supplied workflows are inactive.
To enable the web form, configure the `Feedback Form API Key` Header Auth
credential on the feedback workflow's `Feedback Form Webhook` node. Use the
node's Production URL for the Railway web service, and configure its matching token as
`N8N_WEBHOOK_TOKEN`; see [SETUP_GUIDE.md](./SETUP_GUIDE.md).

## CLI

The n8n CLI documentation supports importing a workflow file; the current
`import:workflow` command implementation also accepts either a workflow object
or an array. Import the collection:

```powershell
docker cp .\workflows.json n8n:/tmp/workflows.json
docker exec -u node n8n n8n import:workflow --input=/tmp/workflows.json
```

Or import individual files:

```powershell
docker cp .\workflows\01_customer_feedback_processing.json n8n:/tmp/01.json
docker exec -u node n8n n8n import:workflow --input=/tmp/01.json
```

By default the CLI deactivates imported workflows. Do not enable an `active
state` import flag in production without reviewing the imported workflows.
CLI import does not replace credential mapping, recipient approval, or runtime
validation.
