import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
WORKFLOW_FILES = [
    "01_customer_feedback_processing.json",
    "02_weekly_intelligence_digest.json",
    "03_error_monitoring.json",
    "04_manual_testing.json",
]


def load_workflow(filename):
    return json.loads((ROOT / "workflows" / filename).read_text(encoding="utf-8"))


class WorkflowStructureTests(unittest.TestCase):
    def test_workflow_files_have_unique_node_ids_and_resolvable_connections(self):
        for filename in WORKFLOW_FILES:
            with self.subTest(filename=filename):
                workflow = load_workflow(filename)
                nodes = workflow["nodes"]
                names = {node["name"] for node in nodes}
                ids = [node["id"] for node in nodes]
                self.assertEqual(len(names), len(nodes))
                self.assertEqual(len(ids), len(set(ids)))
                self.assertFalse(workflow["active"])
                self.assertTrue(
                    any(
                        node["type"] == "n8n-nodes-base.stickyNote"
                        for node in nodes
                    )
                )
                for source, output_map in workflow["connections"].items():
                    self.assertIn(source, names)
                    for output in output_map["main"]:
                        for edge in output:
                            self.assertIn(edge["node"], names)

    def test_intake_persists_before_alert_and_has_review_dedup(self):
        workflow = load_workflow(WORKFLOW_FILES[0])
        names = {node["name"]: node for node in workflow["nodes"]}
        self.assertIn("Get Existing Rows", names)
        self.assertIn("Check Duplicate", names)
        self.assertIn("Update Sent Status", names)
        self.assertEqual(names["Feedback Form Webhook"]["parameters"]["authentication"], "headerAuth")
        self.assertEqual(
            workflow["connections"]["Feedback Form Webhook"]["main"][0][0]["node"],
            "Normalize Web Submission",
        )
        self.assertEqual(
            workflow["connections"]["Normalize Web Submission"]["main"][0][0]["node"],
            "Prepare Input",
        )
        self.assertEqual(workflow["connections"]["Gmail Source?"]["main"][1], [])
        self.assertEqual(
            workflow["connections"]["Parse Result"]["main"][0][0]["node"],
            "Log to Sheet",
        )
        self.assertEqual(
            workflow["connections"]["Log to Sheet"]["main"][0][0]["node"],
            "Needs Review?",
        )
        self.assertEqual(
            names["Classify with Groq"]["retryOnFail"], True
        )
        self.assertEqual(
            names["Classify with Groq"]["maxTries"], 3
        )
        self.assertIn("0.80", names["Classify with Groq"]["parameters"]["jsonBody"])
        self.assertNotIn("Merge", names)

    def test_weekly_digest_schedule_and_timezone(self):
        workflow = load_workflow(WORKFLOW_FILES[1])
        schedule = next(
            node for node in workflow["nodes"]
            if node["type"] == "n8n-nodes-base.scheduleTrigger"
        )["parameters"]["rule"]["interval"][0]
        self.assertEqual(schedule["field"], "weeks")
        self.assertEqual(schedule["triggerAtDay"], [1])
        self.assertEqual(schedule["triggerAtHour"], 9)
        self.assertEqual(schedule["triggerAtMinute"], 0)
        self.assertEqual(workflow["settings"]["timezone"], "Asia/Kolkata")

    def test_weekly_digest_sanitizes_generated_html_before_email(self):
        workflow = load_workflow(WORKFLOW_FILES[1])
        names = {node["name"]: node for node in workflow["nodes"]}
        self.assertIn("Sanitize Digest HTML", names)
        sanitizer = names["Sanitize Digest HTML"]["parameters"]["jsCode"]
        self.assertIn("allowed.has(normalized)", sanitizer)
        self.assertIn(r"<\/\1\s*>", sanitizer)
        self.assertEqual(
            workflow["connections"]["Write Digest with Groq"]["main"][0][0]["node"],
            "Sanitize Digest HTML",
        )
        self.assertEqual(
            workflow["connections"]["Sanitize Digest HTML"]["main"][0][0]["node"],
            "Send Weekly Digest",
        )

    def test_manual_workflow_cannot_send_email_or_write_sheets(self):
        workflow = load_workflow(WORKFLOW_FILES[3])
        types = {node["type"] for node in workflow["nodes"]}
        self.assertNotIn("n8n-nodes-base.gmail", types)
        self.assertNotIn("n8n-nodes-base.googleSheets", types)

    def test_cli_bundle_matches_standalone_files(self):
        collection = json.loads(
            (ROOT / "workflows.json").read_text(encoding="utf-8")
        )
        expected = [load_workflow(filename) for filename in WORKFLOW_FILES]
        self.assertEqual(collection, expected)


if __name__ == "__main__":
    unittest.main()
