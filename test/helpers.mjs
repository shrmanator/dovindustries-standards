import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { after } from "node:test";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

// Run from a Claude Code hook, the tests inherit the session's project folder,
// which would point the hooks under test at that project instead of theirs.
// A test that needs it sets its own.
delete process.env.CLAUDE_PROJECT_DIR;

const created = [];
after(() => created.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** An empty temporary folder, removed when the test file finishes. */
export function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "dovindustries-standards-"));
  created.push(dir);
  return dir;
}

/** A project's files that give it a complete quality gate. */
export const GATE_FILES = {
  "package.json": `${JSON.stringify({ scripts: { "format:check": "x", lint: "x", test: "x" } })}\n`,
  "pyproject.toml":
    "[tool.ruff]\n\n[tool.mypy]\ncheck_untyped_defs = true\n\n[tool.pytest.ini_options]\n",
};

/** A temporary folder that looks like a project root, with a complete gate. */
export function tempProject(marker = "package.json") {
  const dir = tempDir();
  writeFileSync(join(dir, marker), GATE_FILES[marker] ?? "");
  return dir;
}

/**
 * Runs a script in this repo and returns its exit status and output. `env` adds
 * to the current environment; `replaceEnv` replaces it entirely.
 *
 * @param {string} script
 * @param {string[]} [args]
 * @param {{ input?: string, env?: NodeJS.ProcessEnv, replaceEnv?: NodeJS.ProcessEnv,
 *   cwd?: string }} [options]
 */
export function runScript(script, args = [], { input, env, replaceEnv, cwd } = {}) {
  const result = spawnSync("node", [join(REPO_ROOT, script), ...args], {
    encoding: "utf8",
    input,
    cwd,
    env: replaceEnv ?? { ...process.env, ...env },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/**
 * Runs git in `repo`, fails the test if git fails, and returns its output.
 *
 * @param {string} repo
 * @param {...string} args
 */
export function git(repo, ...args) {
  const result = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd: repo,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

/**
 * Writes `files` (path to contents) into `repo`, creating folders.
 *
 * @param {string} repo
 * @param {Record<string, string | Buffer>} files
 */
export function write(repo, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
}

/**
 * A repo with a "base" branch holding `before`, and HEAD adding `after`.
 *
 * @param {Record<string, string | Buffer>} after
 * @param {Record<string, string | Buffer>} [before]
 */
export function repoWithChange(after, before = { "README.md": "hi\n" }) {
  const repo = tempDir();
  git(repo, "init", "-q", "-b", "base");
  write(repo, before);
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "base");
  git(repo, "checkout", "-qb", "change");
  write(repo, after);
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "change");
  return repo;
}

/** The contents of every fenced code block of `language` in `markdown`. */
export function codeBlocks(markdown, language) {
  return [...markdown.matchAll(new RegExp("```" + language + "\\n([\\s\\S]*?)```", "g"))].map(
    (match) => match[1],
  );
}

export const hasRuff = spawnSync("ruff", ["--version"]).status === 0;

/**
 * A stand-in for the program `name`, such as pnpm, that runs `script` (an
 * ES module) instead. Returns the PATH that puts it first, to pass as `env`.
 *
 * @param {string} name
 * @param {string} script
 */
export function fakeCommand(name, script) {
  const bin = tempDir();
  write(bin, {
    "fake.mjs": script,
    [name]: '#!/bin/sh\nexec node "$(dirname "$0")/fake.mjs" "$@"\n',
    [`${name}.cmd`]: '@node "%~dp0fake.mjs" %*\r\n',
  });
  chmodSync(join(bin, name), 0o755);
  const pathKey = Object.keys(process.env).find((key) => key.toUpperCase() === "PATH") ?? "PATH";
  return { [pathKey]: `${bin}${delimiter}${process.env[pathKey]}` };
}
