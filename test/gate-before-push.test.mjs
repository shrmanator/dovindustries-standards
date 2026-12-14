import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { gateSettings, isPush } from "../hooks/gate-before-push.mjs";
import { git, REPO_ROOT, tempDir, write } from "./helpers.mjs";

const HOOK = join(REPO_ROOT, "hooks/gate-before-push.mjs");
const WORKFLOW = ".github/workflows/dovindustries.yml";
const CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";

// Stands in for the installed standards: logs how it was run, and fails when
// a "fail" file exists.
const FAKE_CLI = `import { appendFileSync, existsSync } from "node:fs";
appendFileSync(process.env.GATE_LOG, JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2) }) + "\\n");
if (existsSync(process.env.GATE_FAIL)) { console.log("lint: 2 problems in app/page.tsx"); process.exit(1); }
`;

/** A repository whose app is in frontend/, on a branch one commit past main. */
function project() {
  const dir = tempDir();
  write(dir, {
    [WORKFLOW]: `on:
  push:
    branches: [main]
jobs:
  gate:
    uses: shrmanator/dovindustries-standards/.github/workflows/gate.yml@v0.6.0
    with:
      version: v0.6.0
      # The Node version CI runs on.
      node-version: "22"
      working-directory: frontend
      format: format:changed $BASE
      lint: lint:changed $BASE
`,
    [`frontend/${CLI}`]: FAKE_CLI,
  });
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "base");
  git(dir, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(dir, "commit", "-q", "--allow-empty", "-m", "change");
  return dir;
}

/** Runs the hook as Claude Code would, for one Bash command. */
function hook(dir, command, { fail = false } = {}) {
  const log = join(dir, "gate.log");
  const failFlag = join(dir, fail ? "fail" : "no-fail");
  if (fail) write(dir, { fail: "" });
  const result = spawnSync("node", [HOOK], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command } }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, GATE_LOG: log, GATE_FAIL: failFlag },
  });
  const runs = existsSync(log)
    ? readFileSync(log, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line))
    : [];
  return { ...result, runs };
}

describe("gate before push: which commands are pushes", () => {
  test("finds a push anywhere in the command, with or without git options", () => {
    for (const command of [
      "git push",
      "git push -u origin dov/branch",
      "cd app && git push",
      "FOO=1 git push origin main",
      "git -C app push",
      "git -c http.extraHeader=x push",
      "git add -A; git commit -qm x; git push",
    ]) {
      assert.ok(isPush(command), command);
    }
  });

  test("leaves every other command alone", () => {
    for (const command of ["git status", "git commit -m push", "echo git push", "npm run push"]) {
      assert.ok(!isPush(command), command);
    }
  });
});

describe("gate before push: running the gate CI runs", () => {
  test("reads the version, folder and scripts from the CI workflow", () => {
    assert.deepEqual(gateSettings(project()), {
      version: "v0.6.0",
      folder: "frontend",
      format: "format:changed $BASE",
      lint: "lint:changed $BASE",
      branch: "main",
    });
  });

  test("runs the gate in the app's folder, against the commit the branch started from", () => {
    const dir = project();
    const base = spawnSync("git", ["rev-parse", "HEAD~1"], { cwd: dir, encoding: "utf8" });

    const result = hook(dir, "git push -u origin dov/branch");

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /the gate passed before this push/);
    assert.equal(result.runs.length, 1);
    assert.equal(result.runs[0].cwd, join(dir, "frontend"));
    const sha = base.stdout.trim();
    assert.deepEqual(result.runs[0].args, [
      "gate",
      "--format",
      `format:changed ${sha}`,
      "--lint",
      `lint:changed ${sha}`,
    ]);
  });

  test("blocks the push when the gate fails, and says what failed", () => {
    const result = hook(project(), "git push", { fail: true });

    assert.equal(result.status, 2);
    assert.match(result.stderr, /^Push blocked: the gate failed\./);
    assert.match(result.stderr, /lint: 2 problems in app\/page\.tsx/);
  });

  test("runs nothing for a command that isn't a push", () => {
    const result = hook(project(), "git status", { fail: true });

    assert.equal(result.status, 0);
    assert.deepEqual(result.runs, []);
  });

  test("says so, rather than staying silent, where there is no gate to run", () => {
    const result = hook(tempDir(), "git push");

    assert.equal(result.status, 0);
    assert.match(JSON.parse(result.stdout).systemMessage, /the gate did not run/);
  });
});
