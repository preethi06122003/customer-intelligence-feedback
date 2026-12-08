import json
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import eval as classifier_eval


def valid_payload(**overrides):
    payload = {
        "category": "bug_report",
        "product": "Mobile app",
        "severity": "high",
        "sentiment": "negative",
        "confidence": 0.91,
        "summary": "The mobile app crashes during sign-in.",
        "recommended_action": "Investigate the latest sign-in release.",
        "assigned_team": "engineering",
    }
    payload.update(overrides)
    return payload


class ClassificationParsingTests(unittest.TestCase):
    def test_parses_valid_json_in_markdown_fence(self):
        response = "```json\n{}\n```".format(json.dumps(valid_payload()))
        parsed = classifier_eval.parse_classification(response)
        self.assertEqual(parsed, valid_payload())

    def test_malformed_and_invalid_schema_return_review_fallback(self):
        invalid_outputs = [
            "not JSON",
            "[]",
            json.dumps(valid_payload(confidence=True)),
            json.dumps(valid_payload(assigned_team="attacker@example.com")),
            json.dumps(valid_payload(extra="unexpected")),
            json.dumps(valid_payload(category=[])),
            json.dumps(valid_payload(severity={})),
        ]
        for output in invalid_outputs:
            with self.subTest(output=output):
                result = classifier_eval.parse_classification(output)
                self.assertEqual(result["confidence"], 0.0)
                self.assertEqual(result["assigned_team"], "support")


class MetricsTests(unittest.TestCase):
    def test_metrics_include_per_category_f1_and_confusion_matrix(self):
        metrics = classifier_eval.calculate_metrics(
            ["bug_report", "bug_report", "praise", "complaint"],
            ["bug_report", "complaint", "praise", "complaint"],
        )
        self.assertEqual(metrics["accuracy"], 0.75)
        self.assertEqual(metrics["per_category"]["bug_report"]["recall"], 0.5)
        self.assertEqual(
            metrics["confusion_matrix"]["bug_report"]["complaint"], 1
        )

    def test_sample_dataset_has_unique_ids_and_all_primary_categories(self):
        samples = json.loads(
            (Path(__file__).parent / "sample_emails.json").read_text(
                encoding="utf-8"
            )
        )
        self.assertGreaterEqual(len(samples), 60)
        ids = [sample["id"] for sample in samples]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(
            {sample["expected_category"] for sample in samples},
            classifier_eval.VALID_CATEGORIES,
        )

    def test_dataset_covers_required_input_edge_cases(self):
        samples = json.loads(
            (Path(__file__).parent / "sample_emails.json").read_text(
                encoding="utf-8"
            )
        )
        edge_cases = {
            case
            for sample in samples
            for case in sample.get("edge_cases", [])
        }
        self.assertTrue(
            {
                "ambiguous",
                "critical",
                "duplicate",
                "empty",
                "long",
                "missing_product",
                "multilingual",
                "multiple_issues",
                "off_topic",
                "prompt_injection",
                "sarcasm",
                "very_short",
            }.issubset(edge_cases)
        )
        self.assertGreater(
            max(len(sample["body"]) for sample in samples), 3000
        )


class RequestTests(unittest.TestCase):
    @patch.object(classifier_eval.requests, "post")
    def test_retry_respects_429_header_and_truncates_input(self, mocked_post):
        limited = Mock(status_code=429, headers={"Retry-After": "7"})
        success = Mock(status_code=200)
        success.json.return_value = {
            "choices": [{"message": {"content": json.dumps(valid_payload())}}]
        }
        success.raise_for_status.return_value = None
        mocked_post.side_effect = [limited, success]
        sleeps = []

        result, output_valid = classifier_eval.classify_email(
            {"subject": "Test", "body": "x" * 4000},
            "test-key",
            "System instructions",
            sleep=sleeps.append,
        )

        self.assertTrue(output_valid)
        self.assertEqual(result["category"], "bug_report")
        self.assertEqual(sleeps, [7.0])
        request = mocked_post.call_args.kwargs["json"]
        self.assertEqual(len(request["messages"][1]["content"].split("Body:\n")[1]), 3000)
        self.assertEqual(
            request["response_format"], {"type": "json_object"}
        )


if __name__ == "__main__":
    unittest.main()
