#!/usr/bin/env node
/**
 * Runs the project's gate before a push, and blocks the push when it fails.
 *
 * It runs the gate CI runs, as `.github/workflows/dovindustries.yml` defines
 * it: the standards version, the folder, and the format and lint scripts, with
 * $BASE as the commit the branch started from. So a push that passes here
 * passes the same checks on GitHub, and no push depends on CI minutes.
 *
 * Two callers:
 * - Git's pre-push hook runs it with `--git`, for every push from any agent or
 *   person. Sync installs that hook in each clone.
 * - Claude Code's hook sends the Bash command as JSON on stdin
 *   (`tool_input.command`). It runs the gate for a `git push` only where git's
 *   own hook won't: where that hook isn't installed, or the push skips it with
 *   `--no-verify`. The settings mark it to block when it crashes or times out
 *   too, so a broken hook never lets a push through.
 *
 * Exit code 2 blocks the push, with the end of the gate's output on stderr.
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

/** @typedef {(message: string) => void} Notice */

/** @type {Notice} A message Claude Code shows the person. */
const claudeNotice = (message) => {
  process.stdout.write(`${JSON.stringify({ systemMessage: message })}\n`);
};

/** @type {Notice} Git shows a hook's stderr beside the push. */
const gitNotice = (message) => {
  process.stderr.write(`${message}\n`);
};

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
  return `Push blocked: the gate failed.\nFix what it reports, then push again.\n\n${tail}\n`;
}

/**
 * Runs the gate for a push; returns the exit code for the hook.
 *
 * @param {string} projectDir
 * @param {Notice} notice
 */
export function gateBeforePush(projectDir, notice) {
  const settings = gateSettings(projectDir);
  const workDir = resolve(projectDir, settings?.folder ?? ".");
  const runner = gateRunner(workDir, projectDir, settings?.version);
  if (!settings || !runner) {
    notice(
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
  notice("dovindustries: the gate passed before this push.");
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

/**
 * True when this clone's git pre-push hook runs this script, so a push runs
 * the gate there.
 *
 * @param {string} projectDir
 */
export function gitHookRunsGate(projectDir) {
  const path = git(projectDir, ["rev-parse", "--git-path", "hooks/pre-push"]);
  if (path.status !== 0) return false;
  const hook = resolve(projectDir, path.stdout.trim());
  return existsSync(hook) && readFileSync(hook, "utf8").includes("gate-before-push.mjs");
}

/**
 * The Claude Code hook: gate a push that git's own hook won't.
 *
 * @param {string} projectDir
 */
function claudeHook(projectDir) {
  const command = readCommand();
  if (!isPush(command)) return 0;
  const skipsGitHook = /(^|\s)--no-verify\b/.test(command);
  return gitHookRunsGate(projectDir) && !skipsGitHook
    ? 0
    : gateBeforePush(projectDir, claudeNotice);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = process.argv.includes("--git")
    ? gateBeforePush(process.cwd(), gitNotice)
    : claudeHook(resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd()));
}
