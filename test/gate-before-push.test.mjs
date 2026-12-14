import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { gateSettings, isPush } from "../hooks/gate-before-push.mjs";
import { git, REPO_ROOT, tempDir, write } from "./helpers.mjs";

const HOOK = join(REPO_ROOT, "hooks/gate-before-push.mjs");
const WORKFLOW = ".github/workflows/dovindustries.yml";
const CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";

// Stands in for the installed standards: logs how it was run, and fails the
// commands named in the GATE_FAIL file, such as "gate" or "change-size".
const FAKE_CLI = `import { appendFileSync, existsSync, readFileSync } from "node:fs";
const [command] = process.argv.slice(2);
appendFileSync(process.env.GATE_LOG, JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2) }) + "\\n");
const failing = existsSync(process.env.GATE_FAIL) ? readFileSync(process.env.GATE_FAIL, "utf8") : "";
if (failing.split(" ").includes(command)) {
  console.log(command + ": 2 problems in app/page.tsx");
  console.log("  3:7  error  Unexpected any  @typescript-eslint/no-explicit-any");
  process.exit(1);
}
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
function hook(dir, command, { fail = "" } = {}) {
  const log = join(dir, "gate.log");
  const failFlag = join(dir, "fail");
  write(dir, { fail });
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

describe("gate before push: running the checks CI runs", () => {
  test("reads the version, folder and scripts from the CI workflow", () => {
    assert.deepEqual(gateSettings(project()), {
      version: "v0.6.0",
      folder: "frontend",
      format: "format:changed $BASE",
      lint: "lint:changed $BASE",
      branch: "main",
    });
  });

  test("runs every check CI runs, each in CI's folder, against the branch's base", () => {
    const dir = project();
    const sha = spawnSync("git", ["rev-parse", "HEAD~1"], {
      cwd: dir,
      encoding: "utf8",
    }).stdout.trim();

    const result = hook(dir, "git push -u origin dov/branch");

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /every check passed before this push/);
    assert.deepEqual(
      result.runs.map(({ cwd, args }) => [
        cwd === dir ? "root" : cwd.slice(dir.length + 1),
        ...args,
      ]),
      [
        ["root", "--check"],
        ["root", "change-size", "--base", sha],
        ["root", "file-size", "--base", sha],
        ["frontend", "gate", "--format", `format:changed ${sha}`, "--lint", `lint:changed ${sha}`],
      ],
    );
  });

  test("blocks the push when any check fails, and says what failed", () => {
    for (const failing of ["gate", "change-size", "--check", "file-size"]) {
      const result = hook(project(), "git push", { fail: failing });

      assert.equal(result.status, 2, failing);
      assert.match(result.stderr, /^Push blocked: a check failed\./);
      assert.ok(result.stderr.includes(`${failing}: 2 problems in app/page.tsx`), failing);
    }
  });

  test("says that nothing in a blocked command ran, so a commit before the push didn't either", () => {
    const result = hook(project(), 'git commit -qm "x" && git push', { fail: "gate" });

    assert.equal(result.status, 2);
    assert.match(result.stderr, /None of this command ran, so the commit didn't happen either/);
  });

  test("says how to fix what the checks found", () => {
    const result = hook(project(), "git push", { fail: "gate" });

    assert.match(
      result.stderr,
      /How to fix:\n- @typescript-eslint\/no-explicit-any: Give it a real type/,
    );
  });

  test("runs every check even after one fails, so one push shows all there is to fix", () => {
    const result = hook(project(), "git push", { fail: "change-size gate" });

    assert.equal(result.runs.length, 4);
    assert.match(result.stderr, /--- change size ---[\s\S]*--- gate ---/);
  });
});

describe("gate before push: the large-change escape", () => {
  test("skips only the change-size limit for a commit that gives a reason", () => {
    const dir = project();
    git(dir, "commit", "-q", "--allow-empty", "-m", "Rename\n\nLarge-change: mechanical rename");

    const result = hook(dir, "git push", { fail: "change-size" });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /change size not checked\. Large-change: mechanical rename/);
    assert.ok(!result.runs.some(({ args }) => args[0] === "change-size"));
    assert.equal(result.runs.length, 3);
  });

  test("doesn't skip the size limit for a Large-change line with no reason", () => {
    const dir = project();
    git(dir, "commit", "-q", "--allow-empty", "-m", "Rename\n\nLarge-change:");

    assert.equal(hook(dir, "git push", { fail: "change-size" }).status, 2);
  });

  test("runs nothing for a command that isn't a push", () => {
    const result = hook(project(), "git status", { fail: "gate" });

    assert.equal(result.status, 0);
    assert.deepEqual(result.runs, []);
  });
});

describe("gate before push: where the standards' command comes from", () => {
  test("stops, and says how to update, when the installed standards aren't the pinned version", () => {
    const dir = project();
    write(dir, {
      "frontend/node_modules/@dovindustries/standards/package.json": '{"version":"0.5.1"}',
      "frontend/yarn.lock": "",
    });

    const result = hook(dir, "git push");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /installed v0\.5\.1, but the project pins v0\.6\.0/);
    assert.match(result.stderr, /Run `yarn install` in frontend/);
    assert.deepEqual(result.runs, [], "nothing ran on the outdated copy");
  });

  test("runs the installed standards when they are the pinned version", () => {
    const dir = project();
    write(dir, {
      "frontend/node_modules/@dovindustries/standards/package.json": '{"version":"0.6.0"}',
    });

    assert.equal(hook(dir, "git push").status, 0);
  });

  test("in the standards' own repository, runs its own command", () => {
    const dir = project();
    write(dir, {
      "package.json": JSON.stringify({ name: "@dovindustries/standards" }),
      "scripts/cli.mjs": FAKE_CLI,
      [`frontend/${CLI}`]: "",
    });
    rmSync(join(dir, "frontend", CLI));

    const result = hook(dir, "git push");

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.runs.length, 4);
  });

  test("says so, rather than staying silent, where there is no gate to run", () => {
    const result = hook(tempDir(), "git push");

    assert.equal(result.status, 0);
    assert.match(JSON.parse(result.stdout).systemMessage, /the checks did not run/);
  });
});
