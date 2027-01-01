import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { LAUNCHER } from "../scripts/git-hook.mjs";
import { HOOK_SCRIPT } from "../scripts/hook-script.mjs";
import { git, runScript, tempDir, write } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";
const HOOK_PATH = ".git/hooks/pre-push";
/** A package.json that installs the standards. */
const LISTED = { devDependencies: { "@dovindustries/standards": "github:x/y#v1.0.0" } };

/** A repository with these files. */
function repo(files) {
  const dir = tempDir();
  git(dir, "init", "-q", "-b", "main");
  write(dir, files);
  return dir;
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const scriptsIn = (dir, path = "package.json") =>
  JSON.parse(readFileSync(join(dir, path), "utf8")).scripts;

describe("sync: the script that gives a fresh clone its push check", () => {
  test("adds it where package.json installs the standards, and keeps the rest", () => {
    const text = `${JSON.stringify({ name: "shop", ...LISTED, scripts: { test: "x" } }, null, 4)}\n`;
    const dir = repo({ "package.json": text });

    const { stdout } = runScript(CLI, [dir]);

    const expected = { name: "shop", ...LISTED, scripts: { test: "x", prepare: HOOK_SCRIPT } };
    assert.equal(
      readFileSync(join(dir, "package.json"), "utf8"),
      `${JSON.stringify(expected, null, 4)}\n`,
    );
    assert.match(stdout, /package\.json: added a prepare script/);
    assert.doesNotMatch(runScript(CLI, [dir]).stdout, /prepare/, "says so once");
  });

  test("adds it in the app's folder that dovindustries.json names", () => {
    const dir = repo({
      "dovindustries.json": json({ workingDirectory: "frontend" }),
      "frontend/package.json": json(LISTED),
    });

    runScript(CLI, [dir]);

    assert.equal(scriptsIn(dir, "frontend/package.json").prepare, HOOK_SCRIPT);
  });

  test("leaves a package.json that doesn't install the standards alone", () => {
    const dir = repo({ "package.json": json({ scripts: { test: "x" } }) });

    runScript(CLI, [dir]);

    assert.deepEqual(scriptsIn(dir), { test: "x" });
  });

  test("never changes a prepare script that is there, and says what to add to it", () => {
    const dir = repo({ "package.json": json({ ...LISTED, scripts: { prepare: "build" } }) });

    const { stdout } = runScript(CLI, [dir]);

    assert.equal(scriptsIn(dir).prepare, "build");
    assert.ok(
      stdout.includes(`add \`&& (${HOOK_SCRIPT})\` to the end of its prepare script`),
      stdout,
    );
  });

  test("accepts the command in any script that runs on install", () => {
    const scripts = { postinstall: `build && (${HOOK_SCRIPT})` };
    const dir = repo({ "package.json": json({ ...LISTED, scripts }) });

    runScript(CLI, [dir]);

    assert.deepEqual(scriptsIn(dir), scripts);
  });

  test("adds it as postinstall for Yarn 2 and later, which run no prepare on install", () => {
    const scripts = { prepare: HOOK_SCRIPT };
    const dir = repo({
      "package.json": json({ ...LISTED, scripts }),
      "yarn.lock": "__metadata:\n  version: 8\n",
    });

    runScript(CLI, [dir]);

    assert.deepEqual(scriptsIn(dir), { ...scripts, postinstall: HOOK_SCRIPT });
  });

  test("adds none where the clone's push hook is the project's own", () => {
    const dir = repo({ "package.json": json(LISTED) });
    git(dir, "config", "core.hooksPath", ".husky");

    runScript(CLI, [dir]);

    assert.equal(scriptsIn(dir), undefined);
  });
});

describe("sync --check: the script that gives a fresh clone its push check", () => {
  test("fails while it is missing, until sync adds it", () => {
    const dir = repo({ "package.json": json(LISTED) });
    runScript(CLI, [dir]);
    write(dir, { "package.json": json(LISTED) });

    const missing = runScript(CLI, ["--check", dir]);
    runScript(CLI, [dir]);

    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /package\.json has no prepare script/);
    assert.match(missing.stderr, /run: npx --no dovindustries-standards$/m);
    assert.equal(runScript(CLI, ["--check", dir]).status, 0);
  });

  test("fails with what to add when prepare runs something else", () => {
    const dir = repo({ "package.json": json({ ...LISTED, scripts: { prepare: "build" } }) });
    runScript(CLI, [dir]);

    const result = runScript(CLI, ["--check", dir]);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /to the end of its prepare script/);
    assert.doesNotMatch(result.stderr, /To restore them/, "sync can't fix it");
  });
});

describe("setup: the script that gives a fresh clone its push check", () => {
  test("stops before adding it to a package.json with edits git has not committed", () => {
    // A project that needs nothing else from setup.
    const scripts = { "format:check": "x", lint: "x", test: "x", format: "x", gate: "x" };
    const dir = repo({
      "package.json": json({ ...LISTED, scripts }),
      "eslint.config.mjs": 'import "@dovindustries/standards/eslint/recommended";\n',
    });
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "start");
    const edited = json({ name: "renamed", ...LISTED, scripts });
    write(dir, { "package.json": edited });

    const result = runScript(CLI, ["setup", dir, "--no-install"]);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /package\.json has changes git has not committed/);
    assert.equal(readFileSync(join(dir, "package.json"), "utf8"), edited);
    assert.ok(!existsSync(join(dir, "AGENTS.md")), "changed nothing else");
  });
});

describe("the hook command", () => {
  test("adds the push check to a fresh clone, from a folder inside it", () => {
    const dir = repo({ "package.json": json(LISTED), "frontend/app.js": "" });
    runScript(CLI, [dir]);
    rmSync(join(dir, HOOK_PATH));

    const result = runScript(CLI, ["hook"], { cwd: join(dir, "frontend") });

    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(dir, HOOK_PATH), "utf8"), LAUNCHER);
  });

  test("does nothing, and succeeds, without a repository or the standards in it", () => {
    const plain = repo({ "package.json": "{}\n" });

    for (const cwd of [tempDir(), plain]) {
      const result = runScript(CLI, ["hook"], { cwd });
      assert.deepEqual([result.status, result.stdout, result.stderr], [0, "", ""]);
    }
    assert.ok(!existsSync(join(plain, HOOK_PATH)));
  });
});
