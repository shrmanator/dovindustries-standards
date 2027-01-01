import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { isPush } from "../hooks/gate-before-push.mjs";
import { gateSettings } from "../hooks/gate-config.mjs";
import { git, tempDir, write } from "./helpers.mjs";
import { CLI, CONFIG, FAKE_CLI, HOOK, hook, project, SLOW_CLI } from "./push-fixture.mjs";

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

/** Every check a push runs, in order. */
const CHECKS = [
  "--check",
  "change-size",
  "change-note",
  "change-tests",
  "file-size",
  "type-hints",
  "import-cycles",
  "gate",
];
/** Which checks ran. */
const ran = ({ runs }) => runs.map(({ args }) => args[0]);

describe("gate before push: reading its settings", () => {
  test("reads the folder and scripts from dovindustries.json", () => {
    assert.deepEqual(gateSettings(project()), {
      folder: "frontend",
      format: "format:changed $BASE",
      lint: "lint:changed $BASE",
      branch: "main",
    });
  });

  test("works with package.json defaults and no dovindustries.json", () => {
    const dir = tempDir();
    write(dir, {
      "package.json": JSON.stringify({ devDependencies: { "@dovindustries/standards": "0.6.0" } }),
      [CLI]: FAKE_CLI,
      "node_modules/@dovindustries/standards/package.json": JSON.stringify({ version: "0.6.0" }),
    });
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "base");
    git(dir, "commit", "-q", "--allow-empty", "-m", "change");

    const result = hook(dir, "git push");
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(ran(result), CHECKS);
  });

  test("blocks a workingDirectory outside the repository", () => {
    for (const folder of ["../other", "/elsewhere", "frontend/../../x"]) {
      const dir = project();
      write(dir, { [CONFIG]: JSON.stringify({ workingDirectory: folder }) });

      const result = hook(dir, "git push");

      assert.equal(result.status, 2, folder);
      assert.match(result.stderr, /workingDirectory .* is outside the repository/);
      assert.deepEqual(result.runs, [], "nothing ran");
    }
  });

  test("blocks when dovindustries.json is invalid", () => {
    const dir = tempDir();
    write(dir, { [CONFIG]: "{ not json" });

    const result = hook(dir, "git push");
    assert.equal(result.status, 2);
    assert.match(result.stderr, /cannot read dovindustries\.json/);
  });
});

describe("gate before push: running the push checks", () => {
  test("runs every check in its folder against the branch's base", () => {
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
        ["root", "change-note", "--base", sha],
        ["root", "change-tests", "--base", sha],
        ["root", "file-size", "--base", sha],
        ["root", "type-hints", "--base", sha],
        ["root", "import-cycles", "--base", sha],
        ["frontend", "gate", "--format", `format:changed ${sha}`, "--lint", `lint:changed ${sha}`],
      ],
    );
  });

  test("blocks the push when any check fails, and says what failed", () => {
    for (const failing of CHECKS) {
      const result = hook(project(), "git push", { fail: failing });

      assert.equal(result.status, 2, failing);
      assert.match(result.stderr, /Push blocked: a check failed\./);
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

    assert.deepEqual(ran(result), CHECKS);
    assert.match(result.stderr, /--- change size ---[\s\S]*--- gate ---/);
  });
});

describe("gate before push: what the change is measured against", () => {
  /** @param {string} dir @param {string} ref */
  const sha = (dir, ref) =>
    spawnSync("git", ["rev-parse", ref], { cwd: dir, encoding: "utf8" }).stdout.trim();
  /** The one base every check got, as did the $BASE in the gate's scripts. @param {string} dir */
  const base = (dir) => {
    const { status, stderr, runs } = hook(dir, "git push");
    assert.equal(status, 0, stderr);
    const given = runs
      .slice(1)
      .map(({ args }) => (args[0] === "gate" ? args[2].split(" ")[1] : args[2]));
    assert.equal(new Set(given).size, 1, "every check measures the same change");
    return given[0];
  };

  test("a branch several commits past main is measured from where it left main", () => {
    const dir = project();
    const start = sha(dir, "origin/main");
    git(dir, "commit", "-q", "--allow-empty", "-m", "second");
    git(dir, "commit", "-q", "--allow-empty", "-m", "third");

    assert.equal(base(dir), start);
  });

  test("without the remote's branch, the last commit is measured, by its id", () => {
    const dir = project();
    git(dir, "update-ref", "-d", "refs/remotes/origin/main");
    const previous = sha(dir, "HEAD~1");

    assert.equal(base(dir), previous);
  });

  test("a repository's first commit can be pushed: nothing before it is compared", () => {
    const dir = project();
    git(dir, "update-ref", "-d", "refs/remotes/origin/main");
    git(dir, "reset", "-q", "--soft", "HEAD~1");
    git(dir, "update-ref", "-d", "HEAD");
    git(dir, "commit", "-qm", "first");
    const head = sha(dir, "HEAD");

    assert.equal(base(dir), head);
  });
});

describe("gate before push: reasons in commit messages", () => {
  test("skips only the size limit and the note for a commit that gives a reason", () => {
    const dir = project();
    git(dir, "commit", "-q", "--allow-empty", "-m", "Rename\n\nLarge-change: mechanical rename");

    const result = hook(dir, "git push", { fail: "change-size change-note" });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /change size not checked\. Large-change: mechanical rename/);
    assert.deepEqual(
      ran(result),
      CHECKS.filter((check) => !["change-size", "change-note"].includes(check)),
    );
  });

  test("skips only the test check for a commit that says why there is no test", () => {
    const dir = project();
    git(dir, "commit", "-q", "--allow-empty", "-m", "Move the page\n\nNo-test: it only moved");

    const result = hook(dir, "git push", { fail: "change-tests" });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /new app code not checked\. No-test: it only moved/);
    assert.deepEqual(
      ran(result),
      CHECKS.filter((check) => check !== "change-tests"),
    );
  });

  test("skips nothing for a line with no reason", () => {
    const dir = project();
    git(dir, "commit", "-q", "--allow-empty", "-m", "Rename\n\nLarge-change:\nNo-test:");

    assert.equal(hook(dir, "git push", { fail: "change-size" }).status, 2);
    assert.equal(hook(dir, "git push", { fail: "change-tests" }).status, 2);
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
    assert.deepEqual(ran(result), CHECKS);
  });

  test("says so, rather than staying silent, where there is no gate to run", () => {
    const result = hook(tempDir(), "git push");

    assert.equal(result.status, 0);
    assert.match(JSON.parse(result.stdout).systemMessage, /the checks did not run/);
  });

  test("blocks, naming the folder, when the only project is in a subfolder", () => {
    const dir = tempDir();
    write(dir, { "frontend/package.json": "{}", "node_modules/x/package.json": "{}" });

    const result = hook(dir, "git push");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /the project in frontend\/ has no checks/);
    assert.match(result.stderr, /\{"workingDirectory": "frontend"\}/);
  });
});

describe("gate before push: refuses an install it cannot verify", () => {
  test("blocks when no version is pinned anywhere", () => {
    const dir = project("");
    write(dir, {
      "frontend/node_modules/@dovindustries/standards/package.json": '{"version":"0.6.0"}',
    });

    const result = hook(dir, "git push");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /can't be verified: neither package\.json nor package-lock\.json/);
    assert.deepEqual(result.runs, [], "nothing ran on an unverifiable install");
  });

  test("blocks when the installed package has no readable version", () => {
    const dir = project();
    write(dir, {
      "frontend/node_modules/@dovindustries/standards/package.json": '{"name":"other"}',
    });

    const result = hook(dir, "git push");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /has no readable version, so it can't be proven to match/);
    assert.deepEqual(result.runs, [], "nothing ran on an unverifiable install");
  });
});

describe("never runs the standards from a remote tag", () => {
  // An unreachable registry, so a run that reaches the network fails fast
  // instead of fetching anything. The hook itself must never need it.
  const NO_NETWORK = {
    npm_config_registry: "http://127.0.0.1:9/",
    npm_config_fetch_retries: "0",
  };

  test("blocks the push, telling how to install, when no installed copy exists", () => {
    const dir = project();
    rmSync(join(dir, "frontend", CLI), { force: true });

    const result = hook(dir, "git push", { env: NO_NETWORK });

    assert.equal(result.status, 2);
    assert.match(result.stderr, /the standards aren't installed in this clone/);
    assert.match(result.stderr, /Run `npm install` in the project root, then push again/);
    assert.deepEqual(result.runs, [], "nothing ran without the installed copy");
  });

  test("uses the package-lock.json version when package.json uses a range", () => {
    const dir = project("");
    write(dir, {
      "frontend/package.json": JSON.stringify({
        devDependencies: { "@dovindustries/standards": "^0.6.0" },
      }),
      "frontend/package-lock.json": JSON.stringify({
        packages: { "node_modules/@dovindustries/standards": { version: "0.6.0" } },
      }),
      "frontend/node_modules/@dovindustries/standards/package.json": '{"version":"0.6.0"}',
    });

    assert.equal(hook(dir, "git push", { env: NO_NETWORK }).status, 0);
  });

  test("ignores a version in dovindustries.json: package.json is the pin", () => {
    const dir = project();
    write(dir, {
      [CONFIG]: JSON.stringify({ version: "0.5.1", workingDirectory: "frontend", branch: "main" }),
    });

    assert.equal(hook(dir, "git push", { env: NO_NETWORK }).status, 0);
  });
});

describe("streams each check's output live", () => {
  test("shows each check's output while it runs, with elapsed time", async () => {
    const dir = project();
    write(dir, { [`frontend/${CLI}`]: SLOW_CLI });
    // Prove the output is live, not print-at-the-end: capture write
    // timestamps while the hook runs. The slow check prints its first
    // line immediately and its second after a pause; streaming means the
    // first line is seen well before the check finishes.
    const arrived = new Map();
    await new Promise((/** @type {(value: void) => void} */ resolve, reject) => {
      const start = Date.now();
      const child = spawn("node", [HOOK], {
        stdio: ["pipe", "pipe", "pipe"],
        env: {
          ...process.env,
          CLAUDE_PROJECT_DIR: dir,
          GATE_LOG: join(dir, "gate.log"),
          GATE_FAIL: join(dir, "fail"),
        },
      });
      child.stdin.end(JSON.stringify({ tool_input: { command: "git push" } }));
      let text = "";
      child.stderr.on("data", (chunk) => {
        text += chunk;
        for (const line of text.split("\n")) {
          const at = Date.now() - start;
          if (line.includes("slow: first") && !arrived.has("first")) arrived.set("first", at);
          if (line.includes("slow: second") && !arrived.has("second")) arrived.set("second", at);
        }
      });
      child.on("error", reject);
      child.on("close", (status) => {
        if (status !== 0) assert.fail(`hook exited ${status}: ${text}`);
        assert.match(text, /dovindustries: gate…\n/);
        assert.match(text, /dovindustries: gate done in \d+\.\ds\./);
        resolve();
      });
    });

    assert.ok(arrived.has("first"), "the first line was streamed");
    assert.ok(arrived.has("second"), "the second line was streamed");
    assert.ok(
      arrived.get("second") - arrived.get("first") > 2000,
      "the gap between the lines matches the check's pause",
    );
    assert.ok(arrived.get("first") < 2000, "the first line arrived before the check finished");
  });
});

describe("a killed hook takes its checks with it", () => {
  /** A parent that starts a child and outlives it unless the whole tree dies. */
  const TREE = `const { spawn } = require("node:child_process");
const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 15000)"], { stdio: "ignore" });
console.log(child.pid);
setTimeout(() => {}, 15000);`;

  /** True when `pid` is gone within the timeout. */
  async function exited(pid, timeoutMs = 10000) {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        process.kill(pid, 0);
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ESRCH") return true;
      }
      await sleep(100);
    }
    return false;
  }

  test("killTree ends the process and its child tree", async () => {
    const { killTree } = await import("../hooks/run-check.mjs");

    // Started the way runCheck starts a check: its own process group on POSIX.
    const parent = spawn(process.execPath, ["-e", TREE], {
      stdio: ["ignore", "pipe", "ignore"],
      detached: process.platform !== "win32",
    });
    const grandchild = await new Promise((resolve) => {
      parent.stdout.once("data", (chunk) => resolve(Number(String(chunk).trim())));
    });

    if (parent.pid === undefined) assert.fail("the parent has no pid");
    killTree(parent.pid);
    assert.ok(await exited(parent.pid), "the parent is gone");
    assert.ok(await exited(grandchild), "the child is gone");
  });

  test("killActiveChecks stops a running check", async () => {
    const { killActiveChecks, runCheck } = await import("../hooks/run-check.mjs");

    const pending = runCheck(
      { file: process.execPath, args: ["-e", "setTimeout(() => {}, 20000)"] },
      { name: "slow", args: [], cwd: tempDir() },
    );
    await new Promise((resolve) => setTimeout(resolve, 500));

    assert.equal(killActiveChecks(), 1);
    const result = await pending;
    assert.notEqual(result.status, 0);
    assert.equal(killActiveChecks(), 0);
  });
});
