"""Compare published 0.14.0 against the same CLI in an isolated npm prefix."""

import base64
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from urllib.request import urlopen

PACKAGE = "@dovindustries/standards"
CLI = Path("node_modules") / PACKAGE / "scripts/cli.mjs"
TOOLS = ".standards-tools"
RELEASE = "0.14.0"
COMMIT = "ab1d7bafdc4ed9b76baf26dbde43f9c5e18fe0e7"
INTEGRITY = "sha512-P5Tn3QLWog+RuqyX6JrRqjlPwTBNUWVPp9LaCu68/xDeEHYHywCnKLqek+Jq+J4KquTB03ZFlL7QYnyg5rmmOg=="
INSTALL = ("--ignore-scripts", "--no-audit", "--no-fund", "--workspaces=false")


def run(folder, program, *args, success=True, env=None):
    executable = shutil.which(program)
    if not executable:
        raise RuntimeError(f"Missing {program}")
    result = subprocess.run(
        [executable, *args],
        check=False,
        cwd=folder,
        env=env,
        timeout=120,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        encoding="utf8",
        errors="replace",
    )
    if (result.returncode == 0) != success:
        raise AssertionError(
            f"{program} {args} exited {result.returncode}: {result.stdout}"
        )
    return result.stdout


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data, encoding="utf8")


def lock(folder, version, *, tooling=True):
    flags = ["--legacy-peer-deps"] if tooling else []
    run(
        folder,
        "npm",
        "install",
        "--save-exact",
        "--package-lock-only",
        *INSTALL,
        *flags,
        f"{PACKAGE}@{version}",
    )
    return json.loads((folder / "package-lock.json").read_text())["packages"][
        f"node_modules/{PACKAGE}"
    ]


def reviewed(folder):
    entries = json.loads((folder / "package-lock.json").read_text())["packages"]
    entry = entries[f"node_modules/{PACKAGE}"]
    if entry["integrity"] != INTEGRITY or entry["version"] != RELEASE:
        raise ValueError("unexpected release")


def check_source(statement, commit, integrity):
    definition = statement["predicate"]["buildDefinition"]
    digest = base64.b64decode(integrity.removeprefix("sha512-")).hex()
    workflow = definition["externalParameters"]["workflow"]
    if (
        workflow["repository"]
        != "https://github.com/shrmanator/dovindustries-standards"
    ):
        raise ValueError("unexpected repository")
    if definition["resolvedDependencies"][0]["digest"]["gitCommit"] != commit:
        raise ValueError("unexpected commit")
    if statement["subject"][0]["digest"]["sha512"] != digest:
        raise ValueError("unexpected artifact")


def reference_project(root, kind):
    app = root / "frontend" if kind == "subfolder" else root
    run(root, "git", "init", "-q", "-b", "main")
    if (
        run(root, "git", "rev-parse", "--git-path", "hooks/pre-push").strip()
        != ".git/hooks/pre-push"
    ):
        raise RuntimeError("Test requires the default local Git hooks path")
    write(root / ".gitignore", "node_modules/\n__pycache__/\n")
    if kind != "python":
        scripts = dict.fromkeys(["format:check", "lint", "test"], "node check.cjs")
        if kind == "typescript":
            scripts["typecheck"] = "node check.cjs"
            write(app / "tsconfig.json", "{}")
        write(app / "package.json", json.dumps({"private": True, "scripts": scripts}))
        write(
            app / "check.cjs",
            'require("fs").appendFileSync("ran", process.env.npm_lifecycle_event+"\\n");\n',
        )
    if kind in ("python", "mixed"):
        write(
            app / "pyproject.toml",
            "[tool.ruff]\n[tool.mypy]\ncheck_untyped_defs = true\n",
        )
        write(app / "tests/test_unit.py", "def test_unit():\n    assert True\n")
    folder = "      working-directory: frontend\n" if kind == "subfolder" else ""
    write(
        root / ".github/workflows/dovindustries.yml",
        f"on:\n  push:\n    branches: [main]\njobs:\n  gate:\n"
        f"    uses: shrmanator/dovindustries-standards/.github/workflows/gate.yml@{COMMIT}\n"
        f"    with:\n      version: {COMMIT}\n{folder}",
    )
    return app


def offline(root):
    # Empty npm cache and no Git transports: the legacy npx Git fallback cannot fetch.
    return dict(
        os.environ,
        npm_config_offline="true",
        npm_config_cache=str(root / "empty-cache"),
        GIT_ALLOW_PROTOCOL="",
        npm_config_registry="http://127.0.0.1:9/",
    )


def local_hook(root):
    # Change discovery only in a disposable launcher. Keep managed copies pristine for --check.
    hooks = root / ".dovindustries/hooks"
    experiment = root / ".git/experiment"
    shutil.copytree(hooks, experiment)
    path = experiment / "gate-before-push.mjs"
    text = path.read_text(encoding="utf8")
    old = "const installed = [workDir, projectDir]"
    if text.count(old) != 1:
        raise AssertionError("baseline discovery changed")
    write(path, text.replace(old, f'const installed = [join(projectDir, "{TOOLS}")]'))
    write(
        root / ".git/hooks/pre-push",
        "#!/bin/sh\n"
        f'test -f "{TOOLS}/{CLI.as_posix()}" || {{ echo "missing runner"; exit 2; }}\n'
        "exec node .git/experiment/gate-before-push.mjs --git\n",
    )


class Distribution(unittest.TestCase):
    root: Path
    tools: Path
    audit: str

    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory(prefix="standards comparison ")
        cls.addClassCleanup(temp.cleanup)
        cls.root = Path(temp.name)
        cls.tools = cls.root / "reference"
        write(cls.tools / "package.json", '{"private":true}')
        lock(cls.tools, RELEASE)
        reviewed(cls.tools)
        run(cls.tools, "npm", "ci", "--legacy-peer-deps", *INSTALL)
        cls.audit = run(cls.tools, "npm", "audit", "signatures")

        if not all(
            label in cls.audit
            for label in (
                "audited 1 package ",
                "verified attestation",
                "verified registry signature",
            )
        ):
            raise AssertionError(cls.audit)
        url = "https://registry.npmjs.org/-/npm/v1/attestations/@dovindustries%2fstandards@0.14.0"
        with urlopen(url, timeout=30) as response:
            records = json.load(response)["attestations"]
        (record,) = [
            r for r in records if r["predicateType"] == "https://slsa.dev/provenance/v1"
        ]
        statement = json.loads(
            base64.b64decode(record["bundle"]["dsseEnvelope"]["payload"])
        )
        check_source(statement, COMMIT, INTEGRITY)
        cls.statement = statement

    statement: dict

    def copy_pins(self, root):
        for name in ("package.json", "package-lock.json"):
            write(root / TOOLS / name, (self.tools / name).read_text())

    def test_provenance(self):
        with self.assertRaisesRegex(ValueError, "commit"):
            check_source(self.statement, "0" * 40, INTEGRITY)
        with self.assertRaisesRegex(ValueError, "artifact"):
            check_source(self.statement, COMMIT, "sha512-AAAA")
        with self.assertRaisesRegex(ValueError, "repository"):
            wrong = json.loads(json.dumps(self.statement))
            wrong["predicate"]["buildDefinition"]["externalParameters"]["workflow"][
                "repository"
            ] = "other"
            check_source(wrong, COMMIT, INTEGRITY)

    def test_fresh_clone(self):
        source = self.root / "source"
        source.mkdir()
        reference_project(source, "python")
        self.copy_pins(source)
        run(source, "node", self.tools / CLI, ".")
        run(source, "git", "add", ".")
        run(source, "git", "commit", "-qm", "fixture")
        clone = self.root / "fresh clone"
        run(self.root, "git", "clone", "-q", source, clone)
        self.assertFalse((clone / TOOLS / CLI).exists())
        self.assertFalse((clone / ".git/hooks/pre-push").exists())
        reviewed(clone / TOOLS)
        run(clone, "npm", "ci", "--prefix", TOOLS, "--legacy-peer-deps", *INSTALL)
        run(clone, "node", clone / TOOLS / CLI, ".")
        local_hook(clone)
        output = run(clone, "git", "hook", "run", "pre-push", env=offline(clone))
        self.assertIn("every check passed", output)
        self.assertEqual(run(clone, "git", "diff", "--stat"), "")

    def test_update_and_restore(self):
        folder = self.root / "upgrade" / TOOLS
        write(folder / "package.json", '{"private":true}')
        previous = lock(folder, "0.12.1")
        flags = (*INSTALL, "--legacy-peer-deps")
        run(folder, "npm", "ci", *flags)
        saved = {file: file.read_bytes() for file in folder.glob("*.json")}
        self.assertEqual(lock(folder, RELEASE)["integrity"], INTEGRITY)
        run(folder, "npm", "ci", *flags)
        installed = folder / CLI.parents[1] / "package.json"
        self.assertEqual(json.loads(installed.read_text())["version"], RELEASE)
        lockfile = folder / "package-lock.json"
        write(lockfile, lockfile.read_text().replace(INTEGRITY, previous["integrity"]))
        # An older, valid tarball may be in npm's cache. Check the reviewed pair
        # before accepting the lock, not merely npm ci's exit code.
        with self.assertRaisesRegex(ValueError, "unexpected release"):
            reviewed(folder)
        write(lockfile, lockfile.read_text().replace(previous["integrity"], INTEGRITY))
        write(folder / "package.json", saved[folder / "package.json"].decode())
        failure = run(folder, "npm", "ci", "--offline", *flags, success=False)
        self.assertIn("Invalid:", failure)
        for file, contents in saved.items():
            file.write_bytes(contents)
        run(folder, "npm", "ci", "--offline", *flags)
        self.assertEqual(json.loads(installed.read_text())["version"], "0.12.1")

    def test_hooks(self):
        for kind in ("javascript", "typescript", "python", "mixed", "subfolder"):
            for isolated in (False, True):
                with self.subTest(kind=kind, isolated=isolated):
                    self.compare(kind, isolated)

    def compare(self, kind, isolated):
        root = self.root / f"{kind} {isolated}"
        root.mkdir()
        app = reference_project(root, kind)
        manifest = app / "package.json"
        original = manifest.read_bytes() if manifest.exists() else None
        if isolated:
            self.copy_pins(root)
            reviewed(root / TOOLS)
            run(root, "npm", "ci", "--prefix", TOOLS, "--legacy-peer-deps", *INSTALL)
        elif original:
            lock(app, RELEASE, tooling=False)
            run(app, "npm", "ci", *INSTALL)
        run(root, "node", (root / TOOLS if isolated else self.tools) / CLI, ".")
        if isolated:
            local_hook(root)
        run(root, "git", "add", ".")
        run(root, "git", "commit", "-qm", "fixture")
        run(root, "git", "update-ref", "refs/remotes/origin/main", "HEAD")
        blocked = kind == "python" and not isolated
        output = run(
            root,
            "git",
            "hook",
            "run",
            "pre-push",
            env=offline(root),
            success=not blocked,
        )
        if blocked:
            self.assertIn("Push blocked", output)
            return
        self.assertIn("every check passed", output)
        if isolated:
            self.assertEqual(
                manifest.read_bytes() if manifest.exists() else None, original
            )
            self.assertFalse((app / "package-lock.json").exists())
            self.assertFalse((app / "node_modules").exists())
        if original:
            expected = ["format:check", "lint", "test"]
            if kind == "typescript":
                expected.insert(1, "typecheck")
            self.assertEqual((app / "ran").read_text().splitlines(), expected)
            write(app / "check.cjs", "process.exit(1);")
        else:
            write(app / "tests/test_unit.py", "def test_unit():\n    assert False\n")
        failed = run(
            root, "git", "hook", "run", "pre-push", env=offline(root), success=False
        )
        self.assertIn("--- gate ---", failed)
        if isolated:
            (root / TOOLS / CLI).unlink()
            missing = run(
                root, "git", "hook", "run", "pre-push", env=offline(root), success=False
            )
            self.assertIn("missing runner", missing)


if __name__ == "__main__":
    unittest.main(verbosity=2)
