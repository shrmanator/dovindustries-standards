import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, test } from "node:test";
import { pushFolder, skipsGitHook } from "../hooks/push-command.mjs";
import { parsePushedRefs, pushPlan } from "../hooks/pushed-refs.mjs";
import { git, tempDir } from "./helpers.mjs";
import { HOOK, hook, project } from "./push-fixture.mjs";

const ZERO = "0".repeat(40);
/** @param {string} dir @param {string} ref */
const sha = (dir, ref) =>
  spawnSync("git", ["rev-parse", ref], { cwd: dir, encoding: "utf8" }).stdout.trim();

/**
 * Runs the hook as git's pre-push hook does, with the refs git sends on
 * stdin; returns its result and the checks the stand-in standards ran.
 *
 * @param {string} dir
 * @param {string[][]} lines
 */
function gitHook(dir, lines) {
  const log = join(dir, "gate.log");
  const result = spawnSync("node", [HOOK, "--git"], {
    cwd: dir,
    input: lines.map((words) => words.join(" ")).join("\n"),
    encoding: "utf8",
    env: { ...process.env, GATE_LOG: log, GATE_FAIL: join(dir, "fail") },
  });
  const runs = existsSync(log)
    ? readFileSync(log, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line))
    : [];
  return { ...result, runs };
}

describe("which push git's hook checks", () => {
  test("reads the refs git sends", () => {
    assert.deepEqual(parsePushedRefs(`refs/heads/a ${"1".repeat(40)} refs/heads/a ${ZERO}\n`), [
      {
        localRef: "refs/heads/a",
        localSha: "1".repeat(40),
        remoteRef: "refs/heads/a",
        remoteSha: ZERO,
      },
    ]);
  });

  test("a push that sends nothing, only deletes, or sends tags has nothing to check", () => {
    const head = "1".repeat(40);
    assert.ok("skip" in pushPlan([], head));
    for (const ref of [
      ["(delete)", ZERO, "refs/heads/old", head],
      ["refs/tags/v1.0.0", "2".repeat(40), "refs/tags/v1.0.0", ZERO],
    ]) {
      const [localRef, localSha, remoteRef, remoteSha] = ref;
      assert.ok("skip" in pushPlan([{ localRef, localSha, remoteRef, remoteSha }], head));
    }
  });

  test("a tag pushed onto a branch is checked like a branch", () => {
    const head = "1".repeat(40);
    const onto = { localRef: "refs/tags/v1", localSha: "2".repeat(40), remoteSha: ZERO };

    assert.ok("blocked" in pushPlan([{ ...onto, remoteRef: "refs/heads/main" }], head));
    assert.ok("skip" in pushPlan([{ ...onto, remoteRef: "refs/tags/v1" }], head));
  });

  test("refuses a branch other than the one checked out, naming it", () => {
    const dir = project();
    git(dir, "branch", "other", "HEAD~1");

    const result = gitHook(dir, [
      ["refs/heads/other", sha(dir, "other"), "refs/heads/other", ZERO],
    ]);

    assert.equal(result.status, 2);
    assert.match(result.stderr, /this pushes other, but the checks run on the files checked out/);
  });

  test("checks the checked-out branch, and passes a deletion without checks", () => {
    const dir = project();
    const pushed = gitHook(dir, [["refs/heads/main", sha(dir, "HEAD"), "refs/heads/main", ZERO]]);
    assert.equal(pushed.status, 0, pushed.stderr);
    assert.match(pushed.stderr, /every check passed/);

    const deleted = gitHook(dir, [["(delete)", ZERO, "refs/heads/old", sha(dir, "HEAD")]]);
    assert.equal(deleted.status, 0);
    assert.match(deleted.stderr, /only deletions or tags, so there was nothing to check/);
  });
});

describe("a reason in a commit message covers only its own push", () => {
  /** The base `check` gets, for a push whose remote copy is at `remote`. */
  const baseFor = (check, dir, remote) => {
    rmSync(join(dir, "gate.log"), { force: true });
    const { runs } = gitHook(dir, [
      ["refs/heads/main", sha(dir, "HEAD"), "refs/heads/main", remote],
    ]);
    return runs.find(({ args }) => args[0] === check)?.args[2] ?? "not checked";
  };

  for (const [line, check] of [
    ["Large-change: mechanical rename", "change-size"],
    ["Large-change: mechanical rename", "change-note"],
    ["No-test: it only moved", "change-tests"],
  ]) {
    test(`after "${line}", ${check} measures later pushes from the last one`, () => {
      const dir = project();
      git(dir, "commit", "-q", "--allow-empty", "-m", `Rename\n\n${line}`);

      assert.equal(baseFor(check, dir, ZERO), "not checked", "the push that brings the line");

      const pushed = sha(dir, "HEAD");
      git(dir, "commit", "-q", "--allow-empty", "-m", "more work");
      assert.equal(baseFor(check, dir, pushed), pushed, "the next push counts only its own work");
    });
  }
});

describe("which repository the Claude Code hook checks", () => {
  test("follows cd and git -C to the folder that pushes", () => {
    assert.equal(pushFolder("cd app && git push", "/work"), resolve("/work", "app"));
    assert.equal(pushFolder("git -C ../b push", "/work/a"), resolve("/work", "b"));
    assert.equal(pushFolder('cd "/x y" ; FOO=1 git push', "/work"), resolve("/x y"));
    assert.equal(pushFolder("git status", "/work"), null);
  });

  test("a cd inside brackets ends at the closing bracket, as in a subshell", () => {
    assert.equal(pushFolder("(cd app) && git push", "/work"), "/work");
    assert.equal(pushFolder("(cd app && git push)", "/work"), resolve("/work", "app"));
    assert.equal(pushFolder("cd a && (cd b; make) && git push", "/work"), resolve("/work", "a"));
    assert.equal(pushFolder("((cd b)) ; git -C c push", "/work"), resolve("/work", "c"));
    assert.equal(pushFolder("cd $(git rev-parse --show-toplevel) && git push", "/w"), "/w");
  });

  test("brackets, semicolons and spaces inside quotes are text, not syntax", () => {
    const at = (command) => pushFolder(command, "/work");
    assert.equal(at('git commit -m "fix (x" && cd app && git push'), resolve("/work", "app"));
    assert.equal(at('cd app && git commit -m "done)" && git push'), resolve("/work", "app"));
    assert.equal(at("git commit -m 'a; cd /tmp' && git push"), "/work");
    assert.equal(at('cd "my app" && git push'), resolve("/work", "my app"));
    assert.equal(at("cd my\\ app && git push"), resolve("/work", "my app"));
    assert.equal(at('echo "git push" && git status'), null, "a quoted push is no push");
    assert.equal(at("# git push\ngit status"), null, "a commented push is no push");
    assert.equal(at('cd "$APP" && git push'), "/work", "a variable in quotes still expands");
    assert.equal(at("cd '$APP' && git push"), resolve("/work", "$APP"), "but not in single quotes");
    assert.equal(at("git pu\\\nsh"), "/work", "a line continuation joins the word");
    assert.equal(at("cd app && git push \\\r\n  origin main"), resolve("/work", "app"));
    assert.equal(
      at("cd \\\r\ngit push"),
      resolve("/work", "\r"),
      "it escapes the CR; the LF ends the command",
    );
    assert.equal(at("cd $'it\\'s' ; git -C b push"), resolve("/work", "b"));
    assert.equal(at("cd $'app' && git push"), "/work", "ANSI-C quoting can't be followed");
    assert.equal(at("cd app && out=$(git push 2>&1)"), resolve("/work", "app"));
    assert.equal(at('echo "`git -C b push`"'), resolve("/work", "b"));
    assert.equal(at("FOO=1 BAR=2 git push"), "/work");
  });

  test("a folder the shell works out itself leaves the start folder", () => {
    for (const command of [
      "cd $APP && git push",
      "cd ~/app && git push",
      "cd - && git push",
      "cd `pwd`/app && git push",
      "git -C $APP push",
    ]) {
      assert.equal(pushFolder(command, "/work"), "/work", command);
    }
  });

  test("checks the start folder's repository when the push folder is no repository", () => {
    const session = project();
    const command = `cd ${JSON.stringify(tempDir())} && git push --no-verify`;

    const result = hook(session, command, { fail: "gate", input: { cwd: session } });

    assert.equal(result.status, 2, "the start folder's failing gate blocks it");
  });

  test("checks the repository a cd moved to, not the session's", () => {
    const session = project();
    const other = project();
    const cwd = tempDir();
    const command = `cd ${JSON.stringify(other)} && git push --no-verify`;

    const result = hook(session, command, { fail: "gate", input: { cwd } });

    assert.equal(result.status, 2, "the other repository's failing gate blocks it");
    assert.ok(
      result.runs.every(({ cwd: ran }) => ran.startsWith(other)),
      JSON.stringify(result.runs),
    );
  });

  test("starts from the folder Claude Code says the command runs in", () => {
    const session = project();
    const other = project();

    const result = hook(session, "git push --no-verify", { fail: "gate", input: { cwd: other } });

    assert.equal(result.status, 2);
    assert.ok(result.runs.every(({ cwd: ran }) => ran.startsWith(other)));
  });
});

describe("when git's own hook won't check a push", () => {
  test("sees --no-verify and its relatives however they are quoted", () => {
    for (const command of [
      "git push --no-verify",
      'git push --no-""verify',
      "git push '--no-verify'",
      "git -c core.hooksPath=/dev/null push",
      "GIT_DIR=../other/.git git push",
      "git --git-dir=../other/.git push",
      "git push $FLAGS",
      "out=$(git push --no-verify)",
      "git config core.hooksPath /dev/null; git push",
      "GIT_CONFIG_PARAMETERS=x git push",
      "git --config-env=core.hooksPath=X push",
    ]) {
      assert.ok(skipsGitHook(command), command);
    }
    for (const command of ["git push", "git push origin main", "cd $APP && git push"]) {
      assert.ok(!skipsGitHook(command), command);
    }
  });

  /** A project whose clone has git's pre-push hook, which runs the gate. */
  const withGitHook = () => {
    const dir = project();
    writeFileSync(join(dir, ".git", "hooks", "pre-push"), "node gate-before-push.mjs --git\n");
    return dir;
  };

  test("runs the gate itself for a quoted --no-verify", () => {
    const dir = withGitHook();

    assert.equal(hook(dir, "git push").runs.length, 0, "git's hook covers a plain push");
    assert.equal(hook(dir, 'git push --no-""verify', { fail: "gate" }).status, 2);
  });

  test("checks every repository a command pushes from, not only the first", () => {
    const session = withGitHook();
    const other = project();
    // Git's hook checks the first push; the second repository has none.
    const command = `git push; cd ${JSON.stringify(other)} && git push`;

    const result = hook(session, command, { fail: "gate", input: { cwd: session } });

    assert.equal(result.status, 2, "the second push's failing gate blocks it");
    assert.ok(result.runs.length > 0);
    assert.ok(
      result.runs.every(({ cwd }) => cwd.startsWith(other)),
      "only the second is gated",
    );
  });
});
