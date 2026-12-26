import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "benchmarks"), *sys.path]):
    import eval_export
    import skill_evals


class SharedExports(unittest.TestCase):
    def test_exported_prompts_and_javascript_graders_match(self):
        cases = skill_evals.catalog()
        live = eval_export.promptfoo(cases, "example-model")
        replay = eval_export.promptfoo(cases)
        self.assertEqual(live["prompts"], ["{{scenario}}"])
        self.assertEqual(replay["prompts"], ["{{response}}"])
        self.assertEqual(replay["providers"], ["echo"])
        samples = []
        with tempfile.TemporaryDirectory() as directory:
            eval_export.claude(cases, directory)
            for case, test, offline in zip(cases, live["tests"], replay["tests"], strict=True):
                name = case["id"]
                path = Path(directory) / name / "case.yaml"
                doc = json.loads(path.read_text())
                self.assertEqual(doc["schema_version"], "1.1")
                self.assertEqual(doc["name"], name)
                self.assertIn(case["source"], doc["description"])
                self.assertEqual(doc["execution"]["allowed_tools"], ["Read", "Glob", "Grep", "Skill"])
                self.assertEqual(doc["execution"]["prompt"], skill_evals.prompt(case))
                self.assertEqual(test["vars"], {"scenario": doc["execution"]["prompt"]})
                self.assertEqual(test["metadata"]["source"], case["source"])
                self.assertEqual(doc["graders"], skill_evals.graders(case))
                self.assertEqual(test["assert"], offline["assert"])
                patterns = [a["value"] for a in test["assert"]]
                self.assertEqual(patterns, [g["pattern"] for g in doc["graders"]])
                for check in case["checks"]:
                    self.assertIn(check["hint"], doc["expected_outcome"])
                    self.assertEqual(test["metadata"]["hints"][check["key"]], check["hint"])
                answer = skill_evals.expected(case)
                self.assertTrue(skill_evals.grade(case, answer + "\n")["passed"])
                self.assertIn("format", skill_evals.grade(case, answer + "\n\n")["failures"])
                self.assertEqual(offline["vars"], {"response": answer})
                first = case["checks"][0]
                other = next(v for v in first["choices"] if v != first["answer"])
                wrong = answer.replace(f"{first['key']}={first['answer']}", f"{first['key']}={other}", 1)
                samples.append([name, patterns, answer, wrong])
        script = """
            const assert = require('node:assert/strict');
            for (const [id, patterns, good, wrong] of JSON.parse(require('node:fs').readFileSync(0,'utf8'))) {
                const passes = s => patterns.every(pattern => new RegExp(pattern).test(s));
                assert.ok(passes(good), id);
                assert.ok(passes(good+'\\n'), id);
                for (const bad of [wrong, '', good+'\\n'+good, good+'\\nextra', good+'\\n\\n']) {
                    assert.ok(!passes(bad), id);
                }
            }
        """
        subprocess.run(["node", "-e", script], input=json.dumps(samples), text=True, check=True)

    def test_respondent_data_stays_offline(self):
        case = skill_evals.catalog()[0]
        responses = {case["id"]: "malformed output"}
        test = eval_export.promptfoo([case], responses=responses)["tests"][0]
        self.assertEqual(test["vars"], {"response": "malformed output"})
        with self.assertRaises(ValueError):
            eval_export.promptfoo([case], "external", responses)
        for invalid in [{}, {case["id"]: "file://secret"}, {case["id"]: "{{env}}"}]:
            with self.assertRaises(ValueError):
                eval_export.promptfoo([case], responses=invalid)
        with tempfile.TemporaryDirectory() as directory, self.assertRaises(ValueError):
            eval_export.claude([{**case, "id": "../escape"}], directory)
