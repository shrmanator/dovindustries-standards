#!/usr/bin/env node
/**
 * Runs the project's gate before an agent pushes, and blocks the push when it
 * fails.
 *
 * Claude Code sends the Bash command as JSON on stdin (`tool_input.command`).
 * Anything other than a `git push` goes ahead untouched. For a push, the hook
 * runs the gate CI runs, as `.github/workflows/dovindustries.yml` defines it:
 * the standards version, the folder, and the format and lint scripts, with
 * $BASE as the commit the branch started from. So a push that passes here
 * passes the same checks on GitHub, and no push depends on CI minutes.
 *
 * Exit code 2 blocks the push, with the end of the gate's output on stderr for
 * the agent to fix. The settings mark this hook to block when it crashes or
 * times out too, so a broken hook never lets a push through.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const WORKFLOW = ".github/workflows/dovindustries.yml";
const INSTALLED_CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";
const STANDARDS = "github:shrmanator/dovindustries-standards";
const OUTPUT_LINES = 80;

/** @typedef {{ version?: string, folder: string, format: string, lint: string, branch: string }} GateSettings */

/**
 * True when one of the shell command's parts runs `git push`, with or without
 * git options before it, such as `git -C app push`.
 *
 * @param {string} command
 */
export function isPush(command) {
  return command.split(/[;&|\n()]+/).some((part) => {
    const words = part.trim().split(/\s+/);
    let i = 0;
    while (/^\w+=/.test(words[i] ?? "")) i += 1; // FOO=bar git push
    if (words[i] !== "git") return false;
    i += 1;
    while (words[i]?.startsWith("-")) i += ["-C", "-c"].includes(words[i]) ? 2 : 1;
    return words[i] === "push";
  });
}

/**
 * One `key: value` setting from the workflow, without quotes or a comment.
 *
 * @param {string} text
 * @param {string} key
 */
function setting(text, key) {
  const value = text.match(new RegExp(`^\\s*${key}:\\s*(.+)$`, "m"))?.[1];
  return value
    ?.replace(/\s+#.*$/, "")
    .trim()
    .replace(/^(["'])(.*)\1$/, "$2");
}

/**
 * The gate CI runs, from the project's workflow; null when it has none.
 *
 * @param {string} projectDir
 * @returns {GateSettings | null}
 */
export function gateSettings(projectDir) {
  const path = join(projectDir, WORKFLOW);
  if (!existsSync(path)) return null;
  const text = readFileSync(path, "utf8");
  return {
    version: setting(text, "version"),
    folder: setting(text, "working-directory") ?? ".",
    format: setting(text, "format") ?? "format:check",
    lint: setting(text, "lint") ?? "lint",
    branch: text.match(/branches:\s*\[\s*([^\],\s]+)/)?.[1] ?? "main",
  };
}

/**
 * @param {string} cwd
 * @param {string[]} args
 */
const git = (cwd, args) => spawnSync("git", args, { cwd, encoding: "utf8" });

/**
 * The commit the branch started from, as CI's pull request base would be.
 *
 * @param {string} projectDir
 * @param {string} branch
 */
function baseCommit(projectDir, branch) {
  const base = git(projectDir, ["merge-base", "HEAD", `origin/${branch}`]);
  return base.status === 0 ? base.stdout.trim() : "HEAD~1";
}

/**
 * How to run the gate: the project's installed standards where there are
 * some, which needs no shell on any system, or else the pinned version.
 *
 * @param {string} workDir
 * @param {string} projectDir
 * @param {string | undefined} version
 * @returns {{ file: string, args: string[], shell: boolean } | null}
 */
function gateRunner(workDir, projectDir, version) {
  const cli = [workDir, projectDir].map((dir) => join(dir, INSTALLED_CLI)).find(existsSync);
  if (cli) return { file: process.execPath, args: [cli, "gate"], shell: false };
  if (!version) return null;
  const npx = ["npx", "--yes", `${STANDARDS}#${version}`, "gate"];
  // npx is a .cmd script on Windows, which only the shell can start; the gate
  // itself refuses any argument that isn't a plain word.
  return process.platform === "win32"
    ? { file: npx.join(" "), args: [], shell: true }
    : { file: npx[0], args: npx.slice(1), shell: false };
}

/** @param {string} message */
const warn = (message) => process.stdout.write(`${JSON.stringify({ systemMessage: message })}\n`);

/**
 * Runs the gate with the format and lint scripts CI uses.
 *
 * @param {{ file: string, args: string[], shell: boolean }} runner
 * @param {string[]} options
 * @param {string} workDir
 */
function runGate(runner, options, workDir) {
  const spawnOptions = { cwd: workDir, encoding: /** @type {const} */ ("utf8") };
  if (!runner.shell) return spawnSync(runner.file, [...runner.args, ...options], spawnOptions);
  const line = [runner.file, ...options.map((value) => `"${value}"`)].join(" ");
  return spawnSync(line, { ...spawnOptions, shell: true });
}

/**
 * Why the push was blocked: the end of the gate's output, where it names what failed.
 *
 * @param {import("node:child_process").SpawnSyncReturns<string>} result
 */
function blockedMessage(result) {
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}${result.error?.message ?? ""}`;
  const tail = output.trimEnd().split("\n").slice(-OUTPUT_LINES).join("\n");
  return `The dovindustries gate failed, so this push was blocked. Fix what it reports, then push again.\n\n${tail}\n`;
}

/**
 * Runs the gate for a push; returns the exit code for the hook.
 *
 * @param {string} projectDir
 */
export function gateBeforePush(projectDir) {
  const settings = gateSettings(projectDir);
  const workDir = resolve(projectDir, settings?.folder ?? ".");
  const runner = gateRunner(workDir, projectDir, settings?.version);
  if (!settings || !runner) {
    warn(
      `dovindustries: no ${WORKFLOW} with a version here, so the gate did not run before this push.`,
    );
    return 0;
  }
  const base = baseCommit(projectDir, settings.branch);
  const options = ["--format", settings.format, "--lint", settings.lint].map((value) =>
    value.replaceAll("$BASE", base),
  );
  const result = runGate(runner, options, workDir);
  if (result.status !== 0) {
    process.stderr.write(blockedMessage(result));
    return 2;
  }
  warn("dovindustries: the gate passed before this push.");
  return 0;
}

/** @returns {string} The Bash command the agent is about to run. */
function readCommand() {
  try {
    return String(JSON.parse(readFileSync(0, "utf8"))?.tool_input?.command ?? "");
  } catch {
    return "";
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const projectDir = resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
  process.exitCode = isPush(readCommand()) ? gateBeforePush(projectDir) : 0;
}
