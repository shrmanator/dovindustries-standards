import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after } from "node:test";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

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
  "pyproject.toml": "[tool.ruff]\n\n[tool.mypy]\n",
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

/** The contents of every fenced code block of `language` in `markdown`. */
export function codeBlocks(markdown, language) {
  return [...markdown.matchAll(new RegExp("```" + language + "\\n([\\s\\S]*?)```", "g"))].map(
    (match) => match[1],
  );
}

export const hasRuff = spawnSync("ruff", ["--version"]).status === 0;

// Locally the Ruff tests skip without Ruff; in CI a skip would be a false pass.
if (process.env.CI && !hasRuff) throw new Error("Ruff must be installed in CI.");
