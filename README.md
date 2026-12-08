# Customer Feedback Intelligence

An n8n automation that classifies feedback email and web-form submissions with
Groq, routes trusted category alerts, records reviewed and auto-routed feedback
in Google Sheets, and creates a weekly product-team digest. The public feedback
form is hosted on Vercel, its API on Render, and the n8n workflow service on
Railway.

## Project files

- [Import guide](docs/N8N_IMPORT_GUIDE.md)
- [Setup and deployment guide](docs/SETUP_GUIDE.md)
- [Railway n8n image](Dockerfile)
- [Deployment environment variables](.env.example)
- [API configuration](docs/API_CONFIGURATION.md)
- [Security notes](docs/SECURITY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Audit report](docs/AUDIT_REPORT.md)
- [Test report](docs/TEST_REPORT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Workflows](workflows/)
- [Classifier prompt](prompts/classifier_system_prompt.txt)
- [Labeled synthetic emails](tests/sample_emails.json)

Start with the setup and import guides. Workflows are inactive until
credentials and placeholders are configured. Never commit `.env` files or
send real feedback to a live workflow before reviewing its recipients. Follow
the hosted deployment guide to configure Vercel, Render, n8n, and their secrets.
