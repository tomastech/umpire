from contextlib import chdir
import hashlib
import os
from tempfile import TemporaryDirectory
import json
from datetime import datetime, timezone
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "benchmarks"), *sys.path]):
    import readme as bm
    import release as br


SHA = "a" * 40
SOURCE = {"head": SHA, "tree": "b" * 40}
BUILD = json.dumps(dict(sourceRevision=SOURCE, version="1.2.3", hooks=False)).encode()


def timing(ms):
    return dict(samplesMs=[ms] * 20, medianMs=ms, p95Ms=ms)


def report(version="1.2.3"):
    return dict(mode="release", reportVersion=1, suiteVersion=2, repeat=20, passed=True,
                startedAt="2026-01-01T10:01:00Z", finishedAt="2026-01-01T10:02:00Z",
                checkout=dict(dirty=False, revision=SHA, version=version), sourceRevision=SOURCE,
                environment=dict.fromkeys(bm.ENVIRONMENT, "same"), bundleDigest=hashlib.sha256(BUILD).hexdigest(),
                checks=dict.fromkeys(["timings", "package", "workflows", "assistance", "concurrency"], "pass"),
                results={key: timing(200) for key in bm.LABELS},
                workflows=dict(verification=dict(passed=True, requests=3, childStarts=1, changedInputRan=True)),
                concurrency=dict(gitExchangesFor12RenewalsOf3Claims=dict(atomic=60, scalar=180)))


class ReadmeTests(unittest.TestCase):
    def test_local_table_matches_the_checked_in_readme_and_survives_hosted_refresh(self):
        root = Path(bm.__file__).resolve().parents[1]
        record = json.loads((root / "benchmarks/local-verification.json").read_text())
        local = bm.local_verification(record)
        readme = (root / "README.md").read_text()
        self.assertIn(bm.START + "\n\n" + local + "\n\n### Published release checks", readme)
        for expected in ("374.3 s | 197.2 s | 47.3%", "180.1 s | 130.7 s | 27.4%", "2.73 s | 0.54 s | 80.3%"):
            self.assertIn(expected, " ".join(local.split()))
        entries = [(report(), "first"), (report("1.2.2"), "second")]
        with TemporaryDirectory() as tmp, chdir(tmp), patch.dict(os.environ, PUBLISHED_TAG=""), \
                patch.object(bm, "api", return_value={"workflow_runs": []}), \
                patch.object(bm, "measured_releases", return_value=[0, 1]), \
                patch.object(bm, "evidence", side_effect=lambda i, runs: entries[i]):
            path = Path("README.md")
            path.write_text(bm.update(readme, "Previous hosted results"))
            bm.main()
            updated = path.read_text()
            self.assertEqual(updated, bm.update(readme, local + "\n\n" + bm.render(entries)))
            bm.main()
            self.assertEqual(path.read_text(), updated)

    def test_reject_incomplete_or_unmatched_local_evidence(self):
        record = json.loads(Path(bm.__file__).with_name("local-verification.json").read_text())
        for obj, change in [(record, dict(timingSource="hosted")), (record, dict(order=["AB"] * 3)),
                            (record, dict(base="")), (record, dict(manifestSha256={})),
                            (record["manifestSha256"], dict(B2="unverified")),
                            (record["matchedOutcomes"], dict(browserRetries=1)),
                            (record["seconds"]["browser"], dict(before=[100, 100])),
                            (record["seconds"]["runtime"], dict(after=[197, 197, float("nan")])),
                            (record["seconds"]["runtime"], dict(after=[197, 372, 380]))]:
            with self.subTest(change=change), patch.dict(obj, change), self.assertRaises(ValueError):
                bm.local_verification(record)

    def test_unmeasured_tags_do_not_displace_or_hide_broken_reports(self):
        def release(n, assets=True, **flags):
            reports = [dict(name=f"umpire-benchmarks-1.2.{n}.json")] if assets else []
            return dict(tag_name=f"v1.2.{n}", published_at=f"2026-01-0{n}",
                        draft=False, prerelease=False, assets=reports) | flags

        rows = [release(1), release(2), release(3, assets=False), release(4),
                release(5, draft=True), release(6, prerelease=True), release(7, assets=False)]
        self.assertEqual(bm.measured_releases(rows), [rows[3], rows[1], rows[0]])
        # A present report must still reach evidence validation even if its upload failed.
        rows[3]["assets"][0]["state"] = "starter"
        self.assertEqual(bm.measured_releases(rows)[0], rows[3])
        with self.assertRaisesRegex(ValueError, "Two"):
            bm.measured_releases(rows[2:])

    def test_compare_like_for_like_and_keep_the_rest_of_the_readme(self):
        new, old = report(), report("1.2.2")
        new["results"].update(zip(bm.LABELS, map(timing, [190, 209, 250, 191])))
        entries = [(new, "new run"), (old, "older run")]
        summary = bm.render(entries)
        self.assertIn("diagnostic only", summary)
        self.assertNotIn("%", summary)
        self.assertNotIn("209", summary)
        self.assertNotIn("191", summary)
        self.assertNotIn("p95", summary)
        self.assertIn("180 to 60", summary)
        self.assertIn("shared one check", summary)
        self.assertIn("older run", summary)
        prefix, suffix = "# Umpire\n\n## Benchmarks\n\n" + bm.START, bm.END + "\n\n## Next\nbody\n"
        original = prefix + "\n\nOld\n\n" + suffix
        updated = bm.update(original, summary)
        self.assertEqual(updated, prefix + "\n\n" + summary + "\n\n" + suffix)
        self.assertEqual(updated, bm.update(updated, summary))
        for bad in [original + bm.START, original.replace(bm.END, ""), original.replace("Old", "## Other")]:
            with self.assertRaises(ValueError):
                bm.update(bad, summary)
        for key in ("repeat", "suiteVersion", "environment"):
            with patch.dict(old, {key: None}):
                self.assertIn("not comparable", bm.render(entries))
                self.assertNotIn("up 25%", bm.render(entries))
        old["workflows"]["verification"]["childStarts"] = 2
        old["concurrency"]["gitExchangesFor12RenewalsOf3Claims"]["atomic"] = 70
        self.assertNotIn("shared one check", bm.render(entries))
        self.assertNotIn("180", bm.render(entries))
        for entry, _ in entries:
            entry["concurrency"]["gitExchangesFor12RenewalsOf3Claims"] = dict(atomic=36, scalar=108)
        self.assertIn("108 to 36", bm.render(entries))

    def test_unverified_evidence_stops_the_update(self):
        with patch.object(bm, "git", return_value=SOURCE["tree"]):
            bm.validate(report(), "1.2.3", SHA, BUILD)
            for path, key, value in [
                ([], "mode", "quick"), ([], "passed", False), ([], "bundleDigest", "wrong"),
                (["checks"], "workflows", "fail"), (["checkout"], "dirty", True),
                (["checkout"], "revision", "c" * 40), ([], "repeat", 19),
                (["results", "delivery-proof"], "medianMs", 30),
                (["results", "delivery-proof"], "p95Ms", 300),
                (["results", "delivery-proof"], "samplesMs", [200] * 19),
            ]:
                data = report()
                obj = data
                for field in path:
                    obj = obj[field]
                obj[key] = value
                with self.subTest(key=key), self.assertRaises(ValueError):
                    bm.validate(data, "1.2.3", SHA, BUILD)
        with patch.object(bm.subprocess, "check_output", return_value=b"other"):
            with self.assertRaisesRegex(ValueError, "digest"):
                bm.asset(dict(assets=[dict(id=123, name="report", state="uploaded", digest="wrong")]), "report")

    def test_run_belongs_to_the_release_and_is_unique(self):
        release = dict(tag_name="v1.2.3", draft=False, prerelease=False)
        run = dict(id=45, head_branch="main", head_sha=SHA, conclusion="success",
                   path=".github/workflows/release.yml", event="workflow_dispatch",
                   created_at="2026-01-01T10:00:00Z", updated_at="2026-01-01T10:05:00Z")
        uploaded = datetime(2026, 1, 1, 10, 3, tzinfo=timezone.utc)
        data = report()
        with patch.object(bm, "asset", side_effect=lambda *a: (json.dumps(data).encode(), uploaded)), \
             patch.object(bm, "git", side_effect=lambda *a: SOURCE["tree"] if "tree" in a[-1] else SHA), \
             patch.object(bm.subprocess, "check_output", return_value=BUILD):
            for bad in ([], [run, run], [dict(run, conclusion="failure")], [dict(run, head_sha="different")],
                        [dict(run, path="another.yml")], [dict(run, updated_at="2026-01-01T10:02:30Z")]):
                with self.assertRaises(ValueError):
                    bm.evidence(release, bad)
            _, link = bm.evidence(release, [run])
            self.assertIn("/actions/runs/45", link)
            self.assertIn("/v1.2.3/umpire-benchmarks-1.2.3.json", link)
            data["releaseRunId"] = "46"
            with self.assertRaises(ValueError):
                bm.evidence(release, [run])
            self.assertIn("/actions/runs/46", bm.evidence(release, [dict(run, id=46)])[1])

            post = dict(run, id=46, path=".github/workflows/release-benchmarks.yml",
                        event="release", head_branch="v1.2.3")
            release["published_at"] = "2026-01-01T10:00:00Z"
            self.assertIn("/actions/runs/46", bm.evidence(release, [post])[1])
            manual = dict(post, event="workflow_dispatch", head_branch="main")
            self.assertIn("/actions/runs/46", bm.evidence(release, [manual])[1])
            for bad in [dict(manual, head_branch="other"), dict(post, head_sha="different"), dict(post, event="pull_request"),
                        dict(post, id=47), dict(post, conclusion="failure")]:
                with self.assertRaises(ValueError):
                    bm.evidence(release, [bad])
            release["published_at"] = "2026-01-01T10:01:30Z"
            with self.assertRaises(ValueError):
                bm.evidence(release, [post])


class PublishedReleaseTests(unittest.TestCase):
    def test_only_the_published_tag_on_main_and_matching_package_are_eligible(self):
        tag = "v1.2.3"
        release = dict(tag_name=tag, target_commitish=SHA, draft=False, prerelease=False,
                       published_at="2026-01-01T09:00:00Z")
        with patch.object(br, "api", return_value=release), patch.object(br, "asset", return_value=(b"", None)), \
             patch.object(br, "git", side_effect=lambda *a: SOURCE["tree"] if "tree" in a[-1] else SHA), \
             patch.object(br.subprocess, "check_output", return_value=BUILD) as manifest:
            self.assertEqual(br.published(tag, SHA), (release, SHA, BUILD))
            for invalid in [dict(draft=True), dict(prerelease=True), dict(target_commitish="other"),
                            dict(tag_name="v1.2.4"), dict(published_at=None)]:
                with patch.dict(release, invalid), self.assertRaises(ValueError):
                    br.published(tag, SHA)
            with self.assertRaises(ValueError):
                br.published(tag, "other")
            manifest.return_value = json.dumps(dict(json.loads(BUILD), version="1.2.4")).encode()
            with self.assertRaises(ValueError):
                br.published(tag, SHA)

    def test_attach_only_matching_reports_and_reuse_completed_uploads(self):
        release = dict(assets=[])
        offline = dict(report(), releaseRunId="45")
        pair = dict(revision=SHA, dirty=False, version="1.2.3", pairs=[{}, {}, {}],
                    bundleDigest=offline["bundleDigest"])
        files = {"benchmarks": offline, "agents": pair}
        with TemporaryDirectory() as directory:
            output = Path(directory, "outputs")
            env = dict(TAG="v1.2.3", REVISION=SHA, OFFLINE="offline", AGENTS="pair", GITHUB_RUN_ID="45",
                       GITHUB_EVENT_NAME="release", GITHUB_SHA=SHA, GITHUB_RUN_ATTEMPT="1", GITHUB_OUTPUT=str(output))
            with patch.dict(os.environ, env), patch.object(br, "published", return_value=(release, SHA, BUILD)), \
                 patch.object(br, "candidate", side_effect=lambda _, k, d: json.dumps(files[k]).encode()), \
                 patch.object(bm, "git", return_value=SOURCE["tree"]), patch.object(br.subprocess, "run") as upload:
                br.main("plan")
                self.assertIn("artifact=release-benchmarks-1", output.read_text())
                self.assertIn("paired=true", output.read_text())
                for invalid in [dict(revision="wrong"), dict(bundleDigest="wrong"), dict(version="wrong"),
                                dict(dirty=True), dict(pairs=[])]:
                    with patch.dict(pair, invalid), self.assertRaises(ValueError):
                        br.main("attach")
                for invalid in [dict(releaseRunId="40"), dict(bundleDigest="wrong"), dict(passed=False)]:
                    with patch.dict(offline, invalid), self.assertRaises(ValueError):
                        br.main("attach")
                upload.assert_not_called()
                br.main("attach")
                args = upload.call_args.args[0]
                self.assertEqual(args[:4], ["gh", "release", "upload", "v1.2.3"])
                self.assertNotIn("--clobber", args)
                release["assets"] = [dict(name=f"umpire-{kind}-1.2.3.json") for kind in files]
                output.write_text("")
                with patch.object(br, "asset", side_effect=lambda r, n: (json.dumps(files[n.split("-")[1]]).encode(), None)):
                    br.main("plan")
                    self.assertEqual(output.read_text(), f"revision={SHA}\n")
                    br.main("attach")
                upload.assert_called_once()
