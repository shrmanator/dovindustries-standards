"""Measure cancellation across a real hook, a fake CLI, a shell and a live tool."""

import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BASE = "ab1d7bafdc4ed9b76baf26dbde43f9c5e18fe0e7"
CANDIDATE = "f42c4a1d39172bd446cc5ea58c15535642c1585d"
STAND_IN = """
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
spawn("node leaf.cjs", { shell: true, stdio: "ignore" });
setInterval(() => { if (existsSync("stop")) process.exit(1); }, 50);
setTimeout(() => process.exit(1), 15000);
"""
LEAF = """
const fs = require("node:fs");
let count = 0;
setInterval(() => {
  fs.appendFileSync("heartbeat", ".");
  if (++count === 300 || fs.existsSync("stop")) process.exit(0);
}, 50);
"""


def fixture(root, revision):
    files = ["gate-before-push.mjs", "fix-hints.mjs"]
    if revision == CANDIDATE:
        files.append("run-check.mjs")
    for name in files:
        data = subprocess.check_output(
            ["git", "-C", REPO, "show", f"{revision}:hooks/{name}"]
        )
        (root / name).write_bytes(data)
    workflow = root / ".github/workflows/dovindustries.yml"
    workflow.parent.mkdir(parents=True)
    workflow.write_text(
        "on:\n  push:\n    branches: [main]\nwith:\n  version: v0.14.0\n"
    )
    package = root / "node_modules/@dovindustries/standards"
    (package / "scripts").mkdir(parents=True)
    (package / "package.json").write_text('{"version":"0.14.0"}')
    (package / "scripts/cli.mjs").write_text(STAND_IN)
    (root / "leaf.cjs").write_text(LEAF)


def cancel(hook, tree):
    if not tree:
        hook.kill()
    elif sys.platform == "win32":
        subprocess.run(
            ["taskkill", "/pid", str(hook.pid), "/t", "/f"],
            check=True,
            stdout=subprocess.DEVNULL,
            timeout=10,
        )
    else:
        os.killpg(hook.pid, signal.SIGTERM)
    hook.wait(timeout=10)


def measure(root, tree):
    heartbeat = root / "heartbeat"
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node required")
    with subprocess.Popen(
        [node, "gate-before-push.mjs", "--git"],
        cwd=root,
        start_new_session=sys.platform != "win32",
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    ) as hook:
        try:
            deadline = time.monotonic() + 10
            while not heartbeat.exists() or heartbeat.stat().st_size < 3:
                if time.monotonic() > deadline or hook.poll() is not None:
                    raise RuntimeError("fixture did not reach the live tool")
                time.sleep(0.05)
            cancel(hook, tree)
            time.sleep(0.25)
            before = heartbeat.stat().st_size
            time.sleep(0.75)
            return heartbeat.stat().st_size > before
        finally:
            (root / "stop").touch()
            if hook.poll() is None:
                cancel(hook, True)
            time.sleep(0.3)
            if heartbeat.exists():
                stopped = heartbeat.stat().st_size
                time.sleep(0.2)
                if heartbeat.stat().st_size != stopped:
                    raise RuntimeError("fixture cleanup failed")


class Cancellation(unittest.TestCase):
    def compare(self, tree):
        for revision in (BASE, CANDIDATE):
            with (
                self.subTest(hook=revision[:7], tree=tree),
                tempfile.TemporaryDirectory(prefix="hook cancellation ") as temp,
            ):
                root = Path(temp)
                fixture(root, revision)
                self.assertFalse(
                    measure(root, tree), "tool still writing after cancellation"
                )

    def test_kill_hook_alone(self):
        self.compare(False)

    def test_cancel_tree(self):
        self.compare(True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
