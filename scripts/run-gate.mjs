/**
 * Runs a project's quality gate: the format check, type check, lint and tests
 * that `--check` requires to exist. Every check runs even after one fails, so
 * one run shows everything there is to fix.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { gateProblems, TYPECHECK_SCRIPT, usesPyright } from "./gate.mjs";
import { isPythonProject } from "./standards.mjs";

export const USAGE = `Usage: dovindustries-standards gate [--lint "<script> [args]"]

  Runs the quality gate of the project in the current folder: format check,
  type check, lint and tests. --lint names the lint script to run in place of
  "lint", with any arguments, such as "lint:changed origin/master".
`;

/** Lockfile to package manager; npm when there is neither. */
const LOCKFILES = [
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
];

/** @param {string} projectDir */
function packageManager(projectDir) {
  return LOCKFILES.find(([file]) => existsSync(join(projectDir, file)))?.[1] ?? "npm";
}

/**
 * @param {string} projectDir
 * @param {string[]} lint The lint script and its arguments.
 */
function javascriptCommands(projectDir, lint) {
  const manager = packageManager(projectDir);
  /** @type {(script: string, args?: string[]) => string[]} */
  const run = (script, args = []) => {
    // npm passes arguments on to the script only after a "--".
    const passed = args.length && manager === "npm" ? ["--", ...args] : args;
    return [manager, "run", script, ...passed];
  };
  const [lintScript, ...lintArgs] = lint;
  const typecheck = existsSync(join(projectDir, "tsconfig.json")) ? [run(TYPECHECK_SCRIPT)] : [];
  return [run("format:check"), ...typecheck, run(lintScript, lintArgs), run("test")];
}

/** @param {string} projectDir */
function pythonCommands(projectDir) {
  const types = usesPyright(projectDir) ? ["pyright"] : ["mypy", "."];
  const checks = [["ruff", "check", "."], ["ruff", "format", "--check", "."], types, ["pytest"]];
  return checks.map((check) => ["python3", "-m", ...check]);
}

/**
 * The commands the gate runs, in order.
 *
 * @param {string} projectDir
 * @param {string[]} [lint] The lint script and its arguments.
 * @returns {string[][]}
 */
export function gateCommands(projectDir, lint = ["lint"]) {
  return [
    ...(existsSync(join(projectDir, "package.json")) ? javascriptCommands(projectDir, lint) : []),
    ...(isPythonProject(projectDir) ? pythonCommands(projectDir) : []),
  ];
}

/**
 * Runs one command with its output shown; true when it fails.
 *
 * @param {string[]} command
 * @param {string} projectDir
 */
function fails([program, ...args], projectDir) {
  process.stdout.write(`\n$ ${[program, ...args].join(" ")}\n`);
  const result = spawnSync(program, args, { cwd: projectDir, stdio: "inherit" });
  if (result.error) process.stderr.write(`could not run ${program}: ${result.error.message}\n`);
  return result.status !== 0;
}

/**
 * @param {string[]} args
 * @returns {{ lint: string[], error?: undefined } | { error: string }}
 */
function parseArgs(args) {
  if (args.length === 0) return { lint: ["lint"] };
  const lint = args[0] === "--lint" && args.length === 2 ? args[1].trim().split(/\s+/) : [];
  return lint[0] ? { lint } : { error: `expected no arguments, or --lint "<script> [args]"` };
}

/**
 * Runs the command; returns the exit status and what to print. The checks'
 * own output is shown as they run.
 *
 * @param {string[]} args
 * @param {string} [projectDir]
 * @returns {{ status: number, stdout?: string, stderr?: string }}
 */
export function runGate(args, projectDir = process.cwd()) {
  if (args[0] === "--help") return { status: 0, stdout: USAGE };
  const options = parseArgs(args);
  if (options.error !== undefined) return { status: 1, stderr: `${options.error}\n\n${USAGE}` };
  const missing = gateProblems(projectDir);
  if (missing.length) return { status: 1, stderr: `${missing.join("\n")}\n` };
  const commands = gateCommands(projectDir, options.lint);
  if (!commands.length) return { status: 1, stderr: "no package.json or Python project here\n" };
  const failed = commands.filter((command) => fails(command, projectDir));
  if (failed.length) {
    return { status: 1, stderr: `failed:\n${failed.map((c) => `  ${c.join(" ")}`).join("\n")}\n` };
  }
  return { status: 0, stdout: "\nEvery check in the gate passed.\n" };
}
