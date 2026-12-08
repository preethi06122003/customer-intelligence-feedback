# Project Audit Report

**Audit date:** 2026-12-07  
**Scope:** Safe files under this workspace; `.env` contents were not read.

## Initial state

- The workspace contained a classifier prompt, 30 labeled examples, a basic
  Groq evaluator, two n8n workflows, one setup guide, and an unpinned Compose
  file under `.github`.
- No application/backend source, README, `.gitignore`, automated tests, error
  workflow, or manual-test workflow was present in the safe inventory.
- `git ls-files` returned no tracked project files. All project files were
  untracked at audit start; therefore there was no tracked project baseline to
  compare against, and prior commit exposure could not be established.
- `.github/.env` exists and is now covered by `.gitignore`; its values were not
  opened, printed, or sent anywhere.

## Findings and remediation

| Severity | Finding | Action / remaining limitation |
|---|---|---|
| High | Intake joined mutually exclusive branches through a six-input Append Merge, which could wait for branches that never execute. | Removed the Merge dependency; logs before review/alert routing. |
| High | Review threshold and prompt used `0.70`, below the requested initial `0.80`. | Updated the prompt, parser, and routing to `0.80`. |
| High | Model fields were not strictly validated and alert actions/teams were absent. | Added strict classification schema validation, sentiment, recommendation, team, fixed critical escalation, and manual-review fallback. |
| High | Repeated messages could be processed again. | Added a Gmail message-ID lookup and status upsert. Sheets lookup is not atomic; concurrent races and ambiguous send outcomes can still duplicate work. |
| Medium | Feedback rows were not persisted before category alerts. | The intake workflow appends status before sending and updates status afterward. |
| Medium | Digest used a rolling seven-day period and did not calculate sufficient statistics. | Changed to the previous completed Asia/Kolkata calendar week and deterministic category, severity, product, sentiment, review, high-impact, recurring-text, and week-over-week aggregates. |
| Medium | Deployment image was unpinned and had no health check or explicit encryption-key requirement. | Pinned n8n `3.4.4`, bound the UI to localhost, added health check and persistent encryption-key configuration. Runtime remains untested. |
| Medium | No offline tests or broad synthetic dataset. | Added 64 labeled examples and offline unit tests for schema, retry, truncation, metrics, and dataset shape. |
| Medium | No error handling workflow or isolated manual test workflow. | Added both workflows; manual testing uses only synthetic samples and has no Gmail or Sheets node. |
| Low | Workflow credential IDs were nonportable placeholders. | Removed credential IDs; credentials must be mapped in the editor after import. |

## Validation status

- Sample JSON parsing and offline unit tests: **passed**.
- Workflow JSON syntax and structural checks: **passed** locally.
- Representative workflow node configurations passed the connected n8n
  `validate_node_config` checks for Gmail trigger/send, Google Sheets
  read/append/update, HTTP Request, Code, If, Switch, Schedule Trigger, sticky
  note, Error Trigger, and Manual Trigger.
- Compose YAML parsing: **reported separately in the test report**.
- Groq API connectivity, model access, OAuth, email delivery, Docker startup,
  and n8n import: **not tested**. Docker and n8n CLI are absent from this
  environment. No live credentials were used.

## Connected n8n inspection

- The n8n MCP integration responded to context, workflow search, project
  search, credential listing, node type lookup, and node-config validation.
- The connected account exposed **zero workflows**, **zero accessible
  credentials**, and **zero matching team projects**; team projects are not
  enabled. Gateway-managed services are unavailable.
- The MCP surface includes workflow read/search, node and workflow validation,
  SDK-based creation, updates, publication controls, execution, pinned-data
  tests, execution/history inspection, credential metadata, and agent/data
  table administration. No raw workflow-JSON import or generic REST call tool
  was exposed. No write, publish, or execution action was performed.
- Discovered tool inventory by capability:
  - Instance/workflow inspection: `get_instance_context`, `get_instance_activity`,
    `expand_instance_activity`, `search_projects`, `search_workflows`,
    `get_workflow_details`, `get_workflow_history`, `get_workflow_version`,
    `get_workflow_versions_diff`, `search_workflow_executions`,
    `get_workflow_execution`, `get_node_usage`, `get_dependencies`,
    `list_workflow_tags`.
  - Node/workflow authoring and validation: `search_nodes`, `get_node_types`,
    `explore_node_resources`, `get_workflow_sdk_reference`,
    `get_workflow_best_practices`, `validate_node_config`,
    `validate_workflow`, `create_workflow_from_code`, `update_workflow`,
    `migrate_workflow`, `get_migration_report`, `get_migration_findings`,
    `set_migration_finding_status`, `publish_workflow`, `unpublish_workflow`,
    `archive_workflow`, `restore_workflow_version`.
  - Execution: `prepare_workflow_pin_data`, `test_workflow`,
    `execute_workflow`.
  - Credentials and data tables: `list_credentials`,
    `update_credential_description`, `create_data_table`,
    `get_data_table_rows`, `add_data_table_rows`, `add_data_table_column`,
    `delete_data_table_column`, `rename_data_table`,
    `rename_data_table_column`, `search_data_tables`.
  - Agents: `discover_agent_assets`, `create_agent`, `get_agent`,
    `search_agents`, `mutate_agent`, `validate_agent`, `publish_agent`,
    `unpublish_agent`, `archive_agent`, `revert_agent`,
    `update_agent_integration`, `call_agent`, `get_agent_session`,
    `list_agent_sessions`, `list_agent_versions`, `get_agent_builder_reference`,
    `verify_agent_mcp_server`.
  - Skills/preferences: `create_skill`, `get_skill`, `update_skill`,
    `delete_skill`, `search_n8n_skills`, `discover_skill_source`,
    `list_skill_sources`, `import_skills_from_source`,
    `get_user_preferences`, `save_user_preference`,
    `update_user_preference`, `undo_user_preference`.
  - `install_community_node` is also exposed. Tool schemas expose these
    operation capabilities, but the integration does not return a separate
    per-tool authorization matrix. Credential listing returns metadata only;
    credential secret values are not exposed.
- The installed n8n core version was **not exposed** by the available context
  and node-schema tools. Node schema versions are not proof of the instance's
  core version.
- The local shell has no n8n CLI, Docker CLI, `N8N_API_URL`, `N8N_API_KEY`, or
  `GROQ_API_KEY` in its process environment. The `.github/.env` file was not
  read. Consequently, no authenticated REST/CLI fallback or live Groq
  execution was available.

## Known gaps and blockers

- The tagged `.github/.env` could not be inspected. Its current variable names,
  values, or readiness for Compose are unknown.
- No local Docker/n8n runtime was available to test version-specific node
  behavior or imports. The CLI bundle is built as a JSON array based on the
  current upstream `import:workflow` implementation, not a local version test.
- No authenticated request can be claimed as verified. API checks should be
  performed by the owner from a trusted environment without sharing key
  material.
- Direct deployment and n8n pin-data execution remain blocked by the empty
  workflow/credential inventory and absence of an exposed raw-JSON import or
  REST/CLI path. The MCP can create workflows from SDK code, but this pass did
  not convert or deploy the four local JSON exports into that separate
  representation. Do not activate production workflows until credentials,
  sheet IDs, and recipients have been reviewed.
- The intake workflow does not provide complete empty/missing-email validation
  or multilingual guarantees. It redacts common body email/phone patterns but
  cannot guarantee full PII removal; subjects may also contain personal data.
- The Error workflow redacts common token formats, not every possible secret.
- The new `resolution_status` field defaults high/critical reports to
  `unresolved`, but it must be updated by a human or a separate workflow when
  incidents are resolved; it is not synchronized with an external issue tracker.
- Alert send and Sheets status update are separate external operations; a
  timeout after successful Gmail delivery can leave an ambiguous status.
- No week-over-week F1, latency, duplicate-rate, workflow success-rate, or cost
  results are claimed; only mocked/local test behavior is measured.

## Manual configuration

Map Gmail OAuth2, Google Sheets OAuth2, and Groq Header Auth; set Sheet IDs,
recipient addresses, the persistent n8n encryption key, and the error-workflow
association after import. Use non-production accounts for initial execution.
