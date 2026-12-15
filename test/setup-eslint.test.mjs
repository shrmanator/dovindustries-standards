import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, test } from "node:test";
import { askToCreate, createConfig, RULE_SET } from "../scripts/setup-eslint.mjs";
import { eslintStep } from "../scripts/setup.mjs";
import { fakeCommand, git, runScript, tempDir, write } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";
// What ESLint prints when it cannot load a config: the error, then its stack.
const ESLINT_CRASH = [
  "Oops! Something went wrong! :(",
  "",
  'ConfigError: Config "dovindustries/typescript": Cannot redefine plugin "@typescript-eslint".',
  "    at rethrowConfigError (config-array/index.cjs:408:8)",
  "    at Array.reduce (<anonymous>)",
].join("\n");
const PACKAGE_JSON = `${JSON.stringify({ name: "web", devDependencies: { eslint: "1.0.0" } })}\n`;

describe("asking whether to create the ESLint config", () => {
  /** A terminal, or a program's pipe, that answers `answer`. */
  function io(answer, isTTY = true) {
    const input = Object.assign(new PassThrough(), { isTTY });
    const output = Object.assign(new PassThrough(), { isTTY });
    const asked = [];
    output.on("data", (chunk) => asked.push(String(chunk)));
    setImmediate(() => input.write(answer));
    return { input, output, asked, env: {} };
  }

  test("counts only a typed yes", async () => {
    for (const [answer, wanted] of [
      ["y\n", true],
      ["YES\n", true],
      ["\n", false],
      ["n\n", false],
      ["maybe\n", false],
    ]) {
      assert.equal(await askToCreate(io(answer)), wanted, JSON.stringify(answer));
    }
  });

  test("never asks a program or CI, so nothing is created on anyone's behalf", async () => {
    const pipe = io("y\n", false);
    assert.equal(await askToCreate(pipe), false);
    assert.deepEqual(pipe.asked, []);

    const ci = { ...io("y\n"), env: { CI: "true" } };
    assert.equal(await askToCreate(ci), false);
    assert.deepEqual(ci.asked, []);
  });
});

describe("creating the ESLint config", () => {
  let savedPath;
  beforeEach(() => (savedPath = { ...process.env }));
  afterEach(() => Object.assign(process.env, savedPath));

  /**
   * A project whose pnpm exits with `pnpmExit` after changing package.json and
   * writing a lockfile, and whose ESLint exits with `eslintExit`.
   */
  function project(pnpmExit, eslintExit) {
    const dir = tempDir();
    write(dir, {
      "package.json": PACKAGE_JSON,
      "node_modules/eslint/bin/eslint.js": `console.error(${JSON.stringify(ESLINT_CRASH)});
process.exit(${eslintExit});
`,
    });
    Object.assign(
      process.env,
      fakeCommand(
        "pnpm",
        `import { writeFileSync } from "node:fs";
writeFileSync("package.json", "changed by pnpm\\n");
writeFileSync("pnpm-lock.yaml", "lockfileVersion: '9.0'\\n");
if (${pnpmExit}) console.error("ERR_PNPM_FETCH_404 no such package");
process.exit(${pnpmExit});
`,
      ),
    );
    return dir;
  }
  const read = (dir, path) => readFileSync(join(dir, path), "utf8");
  const PNPM = ["pnpm", "add", "-D"];

  test("writes a config that extends the shared rules, once ESLint loads it", async () => {
    const dir = project(0, 0);
    const result = await createConfig(dir, PNPM);

    assert.deepEqual(result, { done: "eslint.config.mjs: created with the shared rules" });
    assert.match(read(dir, "eslint.config.mjs"), new RegExp(`from "${RULE_SET}"`));
    assert.match(read(dir, "eslint.config.mjs"), /extends: \[standards\]/);
  });

  test("puts every file back, byte for byte, when ESLint cannot load the config", async () => {
    const dir = project(0, 2);
    const result = await createConfig(dir, PNPM);

    assert.equal(existsSync(join(dir, "eslint.config.mjs")), false);
    assert.equal(read(dir, "package.json"), PACKAGE_JSON);
    assert.equal(existsSync(join(dir, "pnpm-lock.yaml")), false, "a lockfile it made is removed");
    assert.match(result.todo ?? "", /put every file back, because ESLint could not load it/);
    assert.match(result.todo ?? "", /load it: ConfigError: .*Cannot redefine plugin/);
    assert.doesNotMatch(result.todo ?? "", /rethrowConfigError/, "the error, not its stack");
  });

  test("puts every file back when the plugins do not install", async () => {
    const dir = project(1, 0);
    const result = await createConfig(dir, PNPM);

    assert.equal(existsSync(join(dir, "eslint.config.mjs")), false);
    assert.equal(read(dir, "package.json"), PACKAGE_JSON);
    assert.match(result.todo ?? "", /its plugins did not install: ERR_PNPM_FETCH_404/);
  });
});

describe("setup and uncommitted work", () => {
  /** A git repository with a committed project that needs the gate scripts. */
  function committedProject() {
    const dir = tempDir();
    write(dir, { "package.json": PACKAGE_JSON, "eslint.config.mjs": "export default [];\n" });
    git(dir, "init", "-q");
    git(dir, "add", ".");
    git(dir, "commit", "-q", "-m", "start");
    return dir;
  }

  test("stops before changing a file that has uncommitted edits", () => {
    const dir = committedProject();
    const edited = `${JSON.stringify({ name: "web", version: "2.0.0" })}\n`;
    write(dir, { "package.json": edited });

    const { status, stderr } = runScript(CLI, ["setup", dir, "--no-install"]);

    assert.equal(status, 1);
    assert.match(stderr, /setup changed nothing: package\.json has changes git has not committed/);
    assert.equal(readFileSync(join(dir, "package.json"), "utf8"), edited);
    assert.equal(existsSync(join(dir, "AGENTS.md")), false, "not even the standards are synced");
  });

  test("goes ahead when the files it changes are committed", () => {
    const dir = committedProject();
    write(dir, { "notes.txt": "other work in progress\n" });

    const { status, stderr } = runScript(CLI, ["setup", dir, "--no-install"]);

    assert.equal(status, 0, stderr);
    assert.match(git(dir, "status", "--porcelain"), /M package\.json/);
  });
});

describe("when setup offers the config", () => {
  const PNPM = ["pnpm", "add", "-D"];

  test("waits for the tools: after a failed install it adds nothing and says to run it again", async () => {
    const dir = tempDir();
    write(dir, { "package.json": PACKAGE_JSON });
    const failed = { todo: "Install the tools: ... (it failed: offline)" };

    const result = await eslintStep(PNPM, { projectDir: dir, create: true, installed: failed });

    assert.match(result.todo ?? "", /run setup again once the tools have installed/);
    assert.equal(existsSync(join(dir, "eslint.config.mjs")), false);
  });

  test("without a yes, says how to get it", async () => {
    const result = await eslintStep(PNPM, { projectDir: tempDir(), create: false, installed: {} });

    assert.match(result.todo ?? "", /run setup at a terminal and answer yes/);
  });
});
