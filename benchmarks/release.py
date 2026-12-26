"""Plan and attach measurements of an already published stable Umpire release."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

from readme import REPO, api, asset, git, require, validate


def published(tag, expected):
    require(re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", tag), "Expected a stable version tag")
    release = api(f"releases/tags/{tag}")
    require(release["tag_name"] == tag and not release["draft"] and not release["prerelease"]
            and release["published_at"], "Expected a published stable release")
    revision = git("rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}")
    require(revision == release["target_commitish"] and (not expected or revision == expected)
            and revision in git("log", "--first-parent", "--format=%H", "HEAD").splitlines(),
            "Tag must match the selected release on main")
    version = tag[1:]
    archive, _ = asset(release, f"umpire-{version}.tgz")
    manifest = subprocess.check_output(["tar", "-xzOf", "-", "package/build.json"], input=archive)
    build = json.loads(manifest)
    require(build["sourceRevision"] == dict(head=revision, tree=git("rev-parse", revision + "^{tree}"))
            and build["version"] == version and build["hooks"] is False, "Published package mismatch")
    return release, revision, manifest


def validate_pair(report, revision, version, manifest):
    require(report["dirty"] is False and report["revision"] == revision and report["version"] == version
            and report["bundleDigest"] == sha256(manifest).hexdigest()
            and isinstance(report["pairs"], list) and len(report["pairs"]) == 3, "Agent report mismatch")


def candidate(artifact, kind, directory):
    subprocess.run(["gh", "run", "download", os.environ["GITHUB_RUN_ID"], "--repo", REPO,
                    "--name", artifact, "--dir", directory], check=True)
    file, = directory.glob(f"umpire-{kind}-*.json")
    require(file.is_file() and not file.is_symlink(), "Expected one report")
    return file.read_bytes()


def main(action):
    tag = os.environ["TAG"]
    expected = os.getenv("REVISION") if action == "attach" else (
        os.environ["GITHUB_SHA"] if os.environ["GITHUB_EVENT_NAME"] == "release" else None)
    if action == "attach":
        require(expected, "Missing measured revision")
    release, revision, manifest = published(tag, expected)
    version = tag[1:]
    outputs = {"revision": revision}
    pending = {}
    for kind, field in (("benchmarks", "OFFLINE"), ("agents", "AGENTS")):
        name = f"umpire-{kind}-{version}.json"
        exists = any(item["name"] == name for item in release["assets"])
        if exists:
            data, _ = asset(release, name)
        elif action == "plan":
            if kind == "benchmarks":
                outputs["artifact"] = "release-benchmarks-" + os.environ["GITHUB_RUN_ATTEMPT"]
            else:
                outputs["paired"] = "true"
            continue
        elif kind == "agents" and not os.getenv(field):
            continue
        else:
            with TemporaryDirectory() as directory:
                data = candidate(os.environ[field], kind, Path(directory))
            pending[name] = data
        report = json.loads(data)
        if kind == "benchmarks":
            validate(report, version, revision, manifest)
            if not exists:
                require(report["releaseRunId"] == os.environ["GITHUB_RUN_ID"], "Foreign benchmark run")
        else:
            validate_pair(report, revision, version, manifest)

    if action == "plan":
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            for key, value in outputs.items():
                print(f"{key}={value}", file=out)
    elif pending:
        with TemporaryDirectory() as directory:
            files = [Path(directory, name) for name in pending]
            for file in files:
                file.write_bytes(pending[file.name])
            subprocess.run(["gh", "release", "upload", tag, *files, "--repo", REPO], check=True)


if __name__ == "__main__":
    action, = sys.argv[1:]
    require(action in ("plan", "attach"), "Expected plan or attach")
    main(action)
