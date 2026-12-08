# Test Report

## Local checks performed

- `python -m json.tool` validated all 8 project JSON files, including source
  workflows, numbered exports, and the CLI bundle.
- `python -m unittest discover -s tests -v`: **12 tests passed**, covering
  offline parsing, strict schema, mocked HTTP 429 retry, body truncation,
  metrics, sample data, workflow wiring, and digest sanitization wiring.
- Structural workflow checks: unique node IDs/names, resolved connection
  targets, inactive state, sticky notes, intake logging order and retry
  settings, digest schedule/sanitization wiring, manual-workflow isolation,
  and equality between the standalone exports and CLI bundle.
- PyYAML parsed the Compose file successfully.
- Pylance found no Python syntax errors in `tests/eval.py` or
  `tests/test_workflows.py`.
- The `.github/.env` ignore rule was confirmed with `git check-ignore`; the
  file contents were not read.
- Connected n8n `validate_node_config` returned `valid: true` for 13
  representative configurations spanning the local workflow node types.
- The n8n MCP context and searches responded, but returned no workflows,
  credentials, or team projects; Gateway-managed services were unavailable.
  No workflow was created, changed, published, or executed.

Record measured command outcomes here when running on the target machine.
These checks do not prove n8n runtime importability or remote service behavior.

## Not run / not measured

- Live Groq calls, API-key validity, model availability, usage, and estimated
  cost.
- Gmail or Google Sheets OAuth, delivery, and write permissions.
- Docker Compose startup/health check and n8n CLI import.
- Installed n8n core version and full workflow graph validation against that
  version. The connected tools returned node schemas, not a core version.
- n8n execution with synthetic pinned data. There are no deployed workflow
  IDs to test, and no credentials were available to map.
- Real workflow execution, duplicate rate under concurrency, execution success,
  or P95 production latency.

Docker, n8n CLI, Node.js, and a configured REST API URL/key were unavailable
during this audit. Embedded workflow JavaScript was not runtime-tested.
External API and real-recipient tests were not performed. No classification
accuracy is fabricated; the offline suite tests parser/metrics mechanics, not
model quality. The n8n MCP supports SDK-based workflow creation, but no raw
JSON import or generic REST operation was exposed.

## Run offline tests

```powershell
python -m unittest discover -s tests -v
```

The live `python tests/eval.py` command requires `GROQ_API_KEY` and makes five
external API requests by default. Use `--all` only after reviewing free-tier
limits and accepting the cost/rate-limit implications.
