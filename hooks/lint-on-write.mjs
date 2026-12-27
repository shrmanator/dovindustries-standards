#!/usr/bin/env node
/**
 * Lints one file the moment it is written, so problems surface at write time.
 *
 * Any tool can call it with the file path as its argument. An agent's write
 * hook can instead send JSON on stdin with `tool_input.file_path`, the shape
 * Claude Code sends; the project folder comes from CLAUDE_PROJECT_DIR when set.
 *
 * Reports problems; never edits the file. JavaScript and TypeScript run through
 * the project's own ESLint. Python runs through Ruff, type hints included, plus
 * the 400-line file limit Ruff lacks, but only in projects that have a Ruff
 * config. Both are looked for from the file's folder up to the project folder,
 * so an app in a subfolder (such as frontend/) is linted with its own setup.
 * Anything the project has not set up is skipped, not failed.
 *
 * Exit code 2 means problems were found; they are on stderr. Agents that read
 * hook output get them back and can fix them now.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fixHints } from "./fix-hints.mjs";
import { foldersUp, hasRuffConfig } from "./nearest-config.mjs";
import { lengthProblem } from "./python-lines.mjs";
import { isPythonTest, TYPE_HINT_ARGS } from "./python-types.mjs";

const TIMEOUT_MS = 50_000;
const SCRIPT_FILE = /\.[cm]?[jt]sx?$/;
const ESLINT = "node_modules/eslint/bin/eslint.js";
const projectDir = resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());

/** @returns {string | null} The path of the file the agent wrote. */
function readFilePath() {
  try {
    return JSON.parse(readFileSync(0, "utf8"))?.tool_input?.file_path ?? null;
  } catch {
    return null;
  }
}

/**
 * Runs a linter. Returns null when it passes or is not installed.
 *
 * @param {string} command
 * @param {string[]} args
 * @param {string} cwd
 * @returns {{ status: number | null, output: string } | null}
 */
function run(command, args, cwd) {
  try {
    execFileSync(command, args, {
      cwd,
      stdio: "pipe",
      encoding: "utf8",
      timeout: TIMEOUT_MS,
    });
    return null;
  } catch (caught) {
    const error =
      /** @type {NodeJS.ErrnoException & import("node:child_process").SpawnSyncReturns<string>} */ (
        caught
      );
    if (error.code === "ENOENT") return null;
    const output = `${error.stdout ?? ""}${error.stderr ?? ""}`.trim();
    return {
      status: error.status,
      output: output || `${command} stopped (${error.signal ?? error.status}).`,
    };
  }
}

/** @param {string} file */
function lintScript(file) {
  const folder = foldersUp(file, projectDir).find((dir) => existsSync(join(dir, ESLINT)));
  if (!folder) return null;
  const result = run("node", [join(folder, ESLINT), file], folder);
  // Exit 2 means ESLint could not run (no config, bad config): not a standards problem.
  return result && result.status !== 2 ? result.output : null;
}

/** @param {string} file */
function lintPython(file) {
  const folder = foldersUp(file, projectDir).find(hasRuffConfig);
  if (!folder) return null;
  const tooLong = lengthProblem(readFileSync(file, "utf8"));
  const ruff = run("ruff", ["check", file], folder)?.output;
  const untyped = isPythonTest(relative(projectDir, file))
    ? null
    : run("ruff", [...TYPE_HINT_ARGS, file], folder)?.output;
  return [ruff, untyped, tooLong].filter(Boolean).join("\n\n") || null;
}

/**
 * @param {string} file
 * @returns {string | null}
 */
function lint(file) {
  if (SCRIPT_FILE.test(file)) return lintScript(file);
  if (file.endsWith(".py")) return lintPython(file);
  return null;
}

/** @param {string} file */
function isInsideProject(file) {
  const path = relative(projectDir, file);
  return existsSync(file) && path !== "" && !path.startsWith("..") && !isAbsolute(path);
}

/** @param {string} text Text followed by a blank line, or "" for none. */
const withGap = (text) => (text ? `${text}\n` : "");

const filePath = process.argv[2] ?? readFilePath();
const file = filePath ? resolve(projectDir, filePath) : null;
const problems = file && isInsideProject(file) ? lint(file) : null;

if (file && problems) {
  process.stderr.write(
    `Lint problems in ${relative(projectDir, file)}:\n\n${problems}\n\n${withGap(fixHints(problems))}` +
      "These are the dovindustries standards. Fix them now, not at review.\n",
  );
  process.exit(2);
}
