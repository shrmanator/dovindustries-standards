import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { git, REPO_ROOT, tempDir, write } from "./helpers.mjs";

const PACKAGE = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));
const CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";

/**
 * Copies the publishable `@dovindustries/standards` files and dev tools into
 * `target` so the end-to-end tests run offline with the real packaged code.
 *
 * @param {string} target
 */
function installPackagedStandards(target) {
  const pkgRoot = join(target, "node_modules/@dovindustries/standards");
  mkdirSync(pkgRoot, { recursive: true });
  for (const entry of ["package.json", "README.md", ...(PACKAGE.files ?? [])]) {
    const from = join(REPO_ROOT, entry);
    if (existsSync(from)) cpSync(from, join(pkgRoot, entry), { recursive: true });
  }
  copyDevDependencies(target);
  writeBinShim(target);
}

/** @param {string} target */
function copyDevDependencies(target) {
  const sourceModules = join(REPO_ROOT, "node_modules");
  const targetModules = join(target, "node_modules");
  for (const entry of readdirSync(sourceModules, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "@dovindustries") continue;
    cpSync(join(sourceModules, entry.name), join(targetModules, entry.name), { recursive: true });
  }
}

/** @param {string} target */
function writeBinShim(target) {
  const binDir = join(target, "node_modules/.bin");
  mkdirSync(binDir, { recursive: true });
  const sh = join(binDir, "dovindustries-standards");
  const cmd = join(binDir, "dovindustries-standards.cmd");
  writeFileSync(
    sh,
    '#!/bin/sh\nexec node "$(dirname "$0")/../@dovindustries/standards/scripts/cli.mjs" "$@"\n',
  );
  chmodSync(sh, 0o755);
  writeFileSync(cmd, '@node "%~dp0\\..\\@dovindustries\\standards\\scripts\\cli.mjs" %*\r\n');
}

/** Creates a real TypeScript consumer repo and runs `setup --no-install`. */
function setupConsumerRepo() {
  const dir = tempDir();
  write(dir, {
    "package.json": `${JSON.stringify(
      {
        name: "consumer-app",
        private: true,
        type: "module",
        scripts: { test: 'node --test "test/*.test.mjs"' },
        devDependencies: {
          "@dovindustries/standards": `github:shrmanator/dovindustries-standards#v${PACKAGE.version}`,
          eslint: "^9.0.0",
          prettier: "^3.0.0",
          typescript: "^6.0.0",
        },
      },
      null,
      2,
    )}\n`,
    "tsconfig.json": `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
`,
    "eslint.config.mjs":
      'import { defineConfig } from "eslint/config";\nimport standards from "@dovindustries/standards/eslint/recommended";\n\nexport default defineConfig([{ extends: [standards] }]);\n',
    "src/math.ts": "export function add(a: number, b: number): number {\n  return a + b;\n}\n",
    "test/math.test.mjs":
      'import assert from "node:assert/strict";\nimport { test } from "node:test";\n\ntest("math works", () => {\n  assert.equal(1 + 1, 2);\n});\n',
    ".gitignore": "node_modules/\n",
  });
  installPackagedStandards(dir);
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "initial");

  const setup = spawnSync(process.execPath, [join(dir, CLI), "setup", ".", "--no-install"], {
    cwd: dir,
    encoding: "utf8",
  });
  assert.equal(setup.status, 0, setup.stderr);
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "setup standards");
  // A real remote to push to. Seeding it skips the hook: the seed is the
  // starting point, not what these tests check.
  const remote = tempDir();
  git(remote, "init", "-q", "--bare", "-b", "main");
  git(dir, "remote", "add", "origin", remote);
  git(dir, "push", "-q", "--no-verify", "origin", "main");
  return dir;
}

/**
 * Runs a real `git push`, through the pre-push hook that setup installed.
 *
 * @param {string} dir
 */
function push(dir) {
  return spawnSync("git", ["push", "origin", "main"], {
    cwd: dir,
    encoding: "utf8",
    env: cleanEnv(),
  });
}

/**
 * The commit the remote's main branch holds.
 *
 * @param {string} dir
 */
function remoteMain(dir) {
  return git(dir, "ls-remote", "origin", "refs/heads/main").split("\t")[0];
}

/** Environment without the outer test runner's guard so nested `node --test` runs. */
function cleanEnv() {
  return Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key !== "NODE_TEST_CONTEXT"),
  );
}

/**
 * Runs the push hook as git's pre-push hook would, pushing the checked-out
 * branch to a remote that doesn't have it yet.
 *
 * @param {string} dir
 */
function runGateHook(dir) {
  const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" });
  return spawnSync(
    process.execPath,
    [join(dir, ".dovindustries/hooks/gate-before-push.mjs"), "--git"],
    {
      cwd: dir,
      input: `refs/heads/main ${head.stdout.trim()} refs/heads/main ${"0".repeat(40)}\n`,
      encoding: "utf8",
      env: cleanEnv(),
    },
  );
}

describe("end-to-end consumer package flow", () => {
  test("setup configures a TypeScript project and passes clean changes", () => {
    const dir = setupConsumerRepo();
    assert.ok(existsSync(join(dir, "AGENTS.md")));
    assert.ok(existsSync(join(dir, ".git/hooks/pre-push")));

    write(dir, {
      "src/greet.ts":
        "export function greet(name: string): string {\n  return `hello ${name}`;\n}\n",
    });
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "add greet");

    // One fixed string through the shell: npm is a .cmd script on Windows.
    const npmGate = spawnSync("npm run gate", {
      cwd: dir,
      encoding: "utf8",
      env: cleanEnv(),
      shell: true,
    });
    assert.equal(npmGate.status, 0, `${npmGate.stdout}\n${npmGate.stderr}`);

    const hook = runGateHook(dir);
    assert.equal(hook.status, 0, hook.stderr);
    assert.match(hook.stderr, /every check passed before this push/);
  });

  test("blocks smelly code on write and push with fix hints", () => {
    const dir = setupConsumerRepo();
    write(dir, {
      "src/bad.ts": "export function take(value: any): unknown {\n  return value;\n}\n",
    });

    const onWrite = spawnSync(
      process.execPath,
      [join(dir, ".dovindustries/hooks/lint-on-write.mjs"), "src/bad.ts"],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(onWrite.status, 2);
    assert.match(onWrite.stderr, /no-explicit-any/);
    assert.match(onWrite.stderr, /Give it a real type/);

    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "add smelly file");
    const onPush = runGateHook(dir);
    assert.equal(onPush.status, 2);
    assert.match(onPush.stderr, /Push blocked: a check failed/);
    assert.match(onPush.stderr, /Give it a real type/);
  });

  test("a real git push lands clean code and refuses smelly code", () => {
    const dir = setupConsumerRepo();
    write(dir, {
      "src/greet.ts":
        "export function greet(name: string): string {\n  return `hello ${name}`;\n}\n",
    });
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "add greet");
    const clean = push(dir);
    assert.equal(clean.status, 0, clean.stderr);
    const landed = git(dir, "rev-parse", "HEAD").trim();
    assert.equal(remoteMain(dir), landed);

    write(dir, {
      "src/bad.ts": "export function take(value: any): unknown {\n  return value;\n}\n",
    });
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "add smelly file");
    const smelly = push(dir);
    assert.notEqual(smelly.status, 0);
    assert.match(smelly.stderr, /Push blocked: a check failed/);
    assert.equal(remoteMain(dir), landed);
  });

  test("blocks push when synced standards files are altered", () => {
    const dir = setupConsumerRepo();
    write(dir, { ".dovindustries/hooks/lint-on-write.mjs": "// tampered\n" });
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "edit standards copy");

    const onPush = runGateHook(dir);
    assert.equal(onPush.status, 2);
    assert.match(onPush.stderr, /out of date: \.dovindustries\/hooks\/lint-on-write\.mjs/);
  });
});
