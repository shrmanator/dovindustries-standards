import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { installGitHook, LAUNCHER } from "../scripts/git-hook.mjs";
import { git, REPO_ROOT, runScript, tempDir, write } from "./helpers.mjs";

const HOOK_PATH = ".git/hooks/pre-push";
const CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";

// Stands in for the installed standards, and fails when a "fail" file exists.
const FAKE_CLI = `import { existsSync } from "node:fs";
if (existsSync("fail")) { console.log("lint: 1 problem in app.ts"); process.exit(1); }
`;

function repo() {
  const dir = tempDir();
  git(dir, "init", "-q", "-b", "main");
  return dir;
}

/** A synced project with a remote to push to, its gate faked by FAKE_CLI. */
function project() {
  const dir = repo();
  write(dir, {
    ".github/workflows/dovindustries.yml":
      "on:\n  push:\n    branches: [main]\nwith:\n  version: v0.7.0\n",
    "package.json": "{}\n",
    [CLI]: FAKE_CLI,
    "node_modules/@dovindustries/standards/package.json": JSON.stringify({ version: "0.7.0" }),
  });
  assert.equal(runScript("scripts/cli.mjs", [dir]).status, 0);
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "start");
  const remote = tempDir();
  git(remote, "init", "-q", "--bare");
  git(dir, "remote", "add", "origin", remote);
  return { dir, remote };
}

/** Pushes main for real; returns the result and whether the remote got it. */
function push(dir, remote, ...options) {
  const result = spawnSync("git", ["push", ...options, "origin", "main"], {
    cwd: dir,
    encoding: "utf8",
  });
  const landed = spawnSync("git", ["rev-parse", "--verify", "-q", "main"], { cwd: remote });
  return { ...result, landed: landed.status === 0 };
}

describe("git pre-push hook: installing", () => {
  test("sync adds the hook to the clone, and says so once", () => {
    const dir = repo();
    write(dir, { "package.json": "{}\n" });

    const first = runScript("scripts/cli.mjs", [dir]);
    const second = runScript("scripts/cli.mjs", [dir]);

    assert.equal(readFileSync(join(dir, HOOK_PATH), "utf8"), LAUNCHER);
    if (process.platform !== "win32") {
      assert.ok(statSync(join(dir, HOOK_PATH)).mode & 0o100, "executable");
    }
    assert.match(first.stdout, /Added a git pre-push hook/);
    assert.doesNotMatch(second.stdout, /pre-push/);
  });

  test("leaves a pre-push hook of the project's own alone, and says so", () => {
    const dir = repo();
    write(dir, { [HOOK_PATH]: "#!/bin/sh\necho mine\n" });

    assert.match(String(installGitHook(dir)), /Left your own git pre-push hook/);
    assert.equal(readFileSync(join(dir, HOOK_PATH), "utf8"), "#!/bin/sh\necho mine\n");
  });

  test("adds nothing to a hooks folder the project chose", () => {
    const dir = repo();
    git(dir, "config", "core.hooksPath", ".husky");

    assert.match(String(installGitHook(dir)), /core\.hooksPath is set/);
    assert.ok(!existsSync(join(dir, ".husky")));
  });

  test("does nothing outside a repository root", () => {
    assert.equal(installGitHook(tempDir()), null);
  });
});

describe("git pre-push hook: pushing", () => {
  test("a push goes through when the gate passes", () => {
    const { dir, remote } = project();

    const result = push(dir, remote);

    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.landed);
    assert.match(result.stderr, /every check passed before this push/);
  });

  test("a push is refused when the gate fails, with what failed", () => {
    const { dir, remote } = project();
    write(dir, { fail: "" });

    const result = push(dir, remote);

    assert.notEqual(result.status, 0);
    assert.ok(!result.landed, "nothing reached the remote");
    assert.match(result.stderr, /Push blocked: a check failed/);
    assert.match(result.stderr, /lint: 1 problem in app\.ts/);
  });
});

describe("git pre-push hook: with Claude Code's hook", () => {
  const claudeHook = (dir, command) =>
    spawnSync("node", [join(REPO_ROOT, "hooks/gate-before-push.mjs")], {
      input: JSON.stringify({ tool_input: { command } }),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
    });

  test("Claude's hook leaves a push to git's hook, so the gate runs once", () => {
    const { dir } = project();
    write(dir, { fail: "" });

    assert.equal(claudeHook(dir, "git push origin main").status, 0);
  });

  test("Claude's hook still runs the gate when the push skips git's hook", () => {
    const { dir } = project();
    write(dir, { fail: "" });

    const result = claudeHook(dir, "git push --no-verify origin main");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /Push blocked/);
  });
});
