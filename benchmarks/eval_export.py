"""Export the shared decision cases without changing their prompts or score weights."""
import json
from pathlib import Path

import skill_evals


def claude(cases, directory):
    for case in cases:
        name = case["id"]
        if not skill_evals.TOKEN.fullmatch(name):
            raise ValueError("Invalid case directory name")
        target = Path(directory) / name
        target.mkdir(parents=True)
        document = {
            "schema_version": "1.1",
            "name": name,
            "description": f"{case['source']} · {case['heading']}",
            "tags": [case["source"].split("/")[1]],
            "expected_outcome": "\n".join(f"{c['key']} — {c['hint']}" for c in case["checks"]),
            "execution": {
                "prompt": skill_evals.prompt(case),
                "allowed_tools": ["Read", "Glob", "Grep", "Skill"],
                "timeout_seconds": 180,
            },
            "graders": skill_evals.graders(case),
        }
        (target / "case.yaml").write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n",
                                          encoding="utf-8")


def promptfoo(cases, provider="echo", responses=None):
    replay = provider == "echo"
    if responses is not None:
        if not replay:
            raise ValueError("Recorded answers require the offline echo provider")
        if not isinstance(responses, dict) or set(responses) != {case["id"] for case in cases}:
            raise ValueError("Supply exactly one recorded answer per selected case")
    field = "response" if replay else "scenario"
    tests = []
    for case in cases:
        name = case["id"]
        value = skill_evals.prompt(case)
        if replay:
            value = skill_evals.expected(case) if responses is None else responses[name]
            if (not isinstance(value, str) or value.lstrip().startswith("file://")
                    or any(marker in value for marker in ("{{", "{%", "{#"))):
                raise ValueError(f"{name} requires literal response text")
        tests.append({
            "description": name,
            "metadata": {
                "source": case["source"],
                "heading": case["heading"],
                "hints": {c["key"]: c["hint"] for c in case["checks"]},
            },
            "vars": {field: value},
            "assert": [
                {"type": "regex", "value": g["pattern"], "metric": f"{name}-{g['name']}"}
                for g in skill_evals.graders(case)
            ],
        })
    return {"providers": [provider], "prompts": ["{{" + field + "}}"], "tests": tests}
