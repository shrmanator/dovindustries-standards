/**
 * Runs a project's quality gate: the format check, type check, lint and tests
 * that `--check` requires to exist. Every check runs even after one fails, so
 * one run shows everything there is to fix.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { gateProblems, npmScripts, TYPECHECK_SCRIPT, usesPyright } from "./gate.mjs";
import { isJavascriptProject, isPythonProject } from "./standards.mjs";

export const USAGE = `Usage: dovindustries-standards gate [--format "<script> [args]"] [--lint "<script> [args]"]

  Runs the quality gate of the project in the current folder: format check,
  type check, lint and tests. --format and --lint name the scripts to run in
  place of "format:check" and "lint", with any arguments, such as
  "lint:changed origin/master" for a project with a backlog.
`;

/**
 * The npm scripts a project may swap, each as [script, ...args].
 *
 * @typedef {{ format: string[], lint: string[] }} Scripts
 */

/** @type {Scripts} */
const DEFAULT_SCRIPTS = { format: ["format:check"], lint: ["lint"] };
const OPTIONS = new Map([
  ["--format", "format"],
  ["--lint", "lint"],
]);

/**
 * On Windows these are .cmd scripts, which only the command shell can start.
 * The gate passes the shell one finished string of plain words, so nothing in
 * it can read as shell syntax.
 */
const PACKAGE_MANAGERS = new Set(["npm", "pnpm", "yarn"]);
// Script names and their arguments, such as a commit or a branch.
const PLAIN_WORD = /^[\w.:/@=+-]+$/;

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
 * @param {Scripts} scripts
 */
function javascriptCommands(projectDir, scripts) {
  const manager = packageManager(projectDir);
  /** @type {(script: string, args?: string[]) => string[]} */
  const run = (script, args = []) => {
    // npm passes arguments on to the script only after a "--".
    const passed = args.length && manager === "npm" ? ["--", ...args] : args;
    return [manager, "run", script, ...passed];
  };
  const [format, ...formatArgs] = scripts.format;
  const [lint, ...lintArgs] = scripts.lint;
  const typecheck = existsSync(join(projectDir, "tsconfig.json")) ? [run(TYPECHECK_SCRIPT)] : [];
  return [run(format, formatArgs), ...typecheck, run(lint, lintArgs), run("test")];
}

/**
 * The Python that runs the checks: the active virtual environment's, where
 * one is active, so its pinned tools run; else python3.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @param {string} [platform]
 */
export function python(env = process.env, platform = process.platform) {
  if (!env.VIRTUAL_ENV) return "python3";
  return join(env.VIRTUAL_ENV, platform === "win32" ? "Scripts/python.exe" : "bin/python");
}

/**
 * @param {string} projectDir
 * @param {boolean} testsRun True when the npm test script already runs pytest.
 */
function pythonCommands(projectDir, testsRun) {
  const types = usesPyright(projectDir) ? ["pyright"] : ["mypy", "."];
  const checks = [["ruff", "check", "."], ["ruff", "format", "--check", "."], types];
  return [...checks, ...(testsRun ? [] : [["pytest"]])].map((check) => [python(), "-m", ...check]);
}

/**
 * The commands the gate runs, in order.
 *
 * @param {string} projectDir
 * @param {Partial<Scripts>} [scripts] Scripts to run in place of the defaults.
 * @returns {string[][]}
 */
export function gateCommands(projectDir, scripts = {}) {
  const chosen = { ...DEFAULT_SCRIPTS, ...scripts };
  const javascript = isJavascriptProject(projectDir);
  // A project whose npm test script is its Python suite runs it once, not twice.
  const testsRun = javascript && /\bpytest\b/.test(String(npmScripts(projectDir).test ?? ""));
  return [
    ...(javascript ? javascriptCommands(projectDir, chosen) : []),
    ...(isPythonProject(projectDir) ? pythonCommands(projectDir, testsRun) : []),
  ];
}

/**
 * How to start a command: directly, or on Windows a package manager through
 * the shell, as one string. Node warns against giving the shell a list of
 * arguments, which it joins without escaping.
 *
 * @param {string[]} command
 * @param {NodeJS.Platform} [platform]
 * @returns {{ file: string, args: string[], shell: boolean }}
 */
export function howToStart([program, ...args], platform = process.platform) {
  return platform === "win32" && PACKAGE_MANAGERS.has(program)
    ? { file: [program, ...args].join(" "), args: [], shell: true }
    : { file: program, args, shell: false };
}

/**
 * Runs one command with its output shown; true when it fails.
 *
 * @param {string[]} command
 * @param {string} projectDir
 */
function fails(command, projectDir) {
  process.stdout.write(`\n$ ${command.join(" ")}\n`);
  const { file, args, shell } = howToStart(command);
  const options = { cwd: projectDir, stdio: /** @type {const} */ ("inherit") };
  const result = shell
    ? spawnSync(file, { ...options, shell: true })
    : spawnSync(file, args, options);
  if (result.error) process.stderr.write(`could not run ${command[0]}: ${result.error.message}\n`);
  return result.status !== 0;
}

/**
 * @param {string[]} args
 * @returns {{ scripts: Partial<Scripts>, error?: undefined } | { error: string }}
 */
function parseArgs(args) {
  /** @type {Partial<Scripts>} */
  const scripts = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = /** @type {keyof Scripts | undefined} */ (OPTIONS.get(args[i]));
    const words = (args[i + 1] ?? "").trim().split(/\s+/);
    if (!key || key in scripts || !words[0]) {
      return {
        error: `expected --format "<script> [args]" and --lint "<script> [args]", each once`,
      };
    }
    scripts[key] = words;
  }
  return { scripts };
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
  const commands = gateCommands(projectDir, options.scripts);
  if (!commands.length) return { status: 1, stderr: "no package.json or Python project here\n" };
  // Checked on every platform, so a gate that runs on one runs on all. The
  // virtual environment's Python is a path, run without a shell.
  const words = commands.flatMap(([program, ...rest]) =>
    program === python() ? rest : [program, ...rest],
  );
  const unsafe = words.find((word) => !PLAIN_WORD.test(word));
  if (unsafe) return { status: 1, stderr: `not a plain word: ${unsafe}\n\n${USAGE}` };
  const failed = commands.filter((command) => fails(command, projectDir));
  if (failed.length) {
    return { status: 1, stderr: `failed:\n${failed.map((c) => `  ${c.join(" ")}`).join("\n")}\n` };
  }
  return { status: 0, stdout: "\nEvery check in the gate passed.\n" };
}
