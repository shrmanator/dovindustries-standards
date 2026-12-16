#!/usr/bin/env node
/**
 * Runs every check CI runs before a push, and blocks the push when one fails:
 * the standards are up to date, the change and its Python files are within
 * the size limits, and the gate passes. It reads them as
 * `.github/workflows/dovindustries.yml` defines them: the standards version,
 * the folder, and the format and lint scripts, with $BASE as the commit the
 * branch started from. So a push that passes here passes the same checks on
 * GitHub, and nothing is skipped when CI can't run. A commit line
 * `Large-change: <reason>` skips the change-size limit, as the large-change
 * label does on a pull request.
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
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fixHints } from "./fix-hints.mjs";
import { runCheck } from "./run-check.mjs";

const WORKFLOW = ".github/workflows/dovindustries.yml";
const INSTALLED_CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";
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

/** @typedef {{ file: string, args: string[] }} Runner */
/** @typedef {import("./run-check.mjs").Check} Check */
/** @typedef {import("./run-check.mjs").CheckResult} CheckResult */

/**
 * The standards' own command, when this is the standards' own repository,
 * which can't install itself as a package; null anywhere else.
 *
 * @param {string} projectDir
 */
function ownCli(projectDir) {
  try {
    const { name } = JSON.parse(readFileSync(join(projectDir, "package.json"), "utf8"));
    return name === "@dovindustries/standards" ? join(projectDir, "scripts/cli.mjs") : null;
  } catch {
    return null;
  }
}

/**
 * How to run the standards' command: the project's installed copy where there
 * is one, or the standards' own in their repository, which need no shell on
 * any system. Never fetched from a remote ref: a movable tag could swap the
 * code this hook executes, so a missing install returns null instead.
 *
 * @param {string} workDir
 * @param {string} projectDir
 * @returns {Runner | null}
 */
function standardsRunner(workDir, projectDir) {
  const installed = [workDir, projectDir].map((dir) => join(dir, INSTALLED_CLI));
  const cli = installed.find(existsSync) ?? ownCli(projectDir);
  return cli ? { file: process.execPath, args: [cli] } : null;
}

/** Lockfile, then the command that installs what it pins. */
const INSTALLS = [
  ["pnpm-lock.yaml", "pnpm install"],
  ["yarn.lock", "yarn install"],
  ["package-lock.json", "npm install"],
];

/**
 * The version in a package's own package.json; null when it can't be read.
 *
 * @param {string} packageDir
 * @returns {string | null}
 */
function installedVersion(packageDir) {
  try {
    return JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")).version ?? null;
  } catch {
    return null;
  }
}

/** @param {string} appDir */
const installCommand = (appDir) =>
  INSTALLS.find(([file]) => existsSync(join(appDir, file)))?.[1] ?? "npm install";

/**
 * The pinned standards version: from the workflow when it names one, else
 * from the exact dependency the lockfile installs, since the workflow now
 * pins a commit SHA rather than a version tag.
 *
 * @param {string | undefined} version
 * @param {string} projectDir
 * @returns {string | null}
 */
export function pinnedVersion(version, projectDir) {
  const fromWorkflow = version?.match(/^v?(\d+\.\d+\.\d+)$/)?.[1];
  if (fromWorkflow) return fromWorkflow;
  try {
    const pinned = JSON.parse(readFileSync(join(projectDir, "package.json"), "utf8"))
      .devDependencies?.["@dovindustries/standards"];
    return typeof pinned === "string" ? (pinned.match(/^v?(\d+\.\d+\.\d+)$/)?.[1] ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * Why the installed standards can't be trusted: they aren't the version the
 * project pins, so the checks would run outdated rules. Refusing to read a
 * pin the project does name as a match also refuses an install nobody can
 * name, so it blocks instead. null only when they match, or in the standards'
 * own repository, where the command is the checkout itself.
 *
 * @param {Runner} runner
 * @param {string | undefined} version The version the CI workflow pins, such as "v0.9.0".
 * @param {string} projectDir
 */
function outdatedInstall(runner, version, projectDir) {
  const pinned = pinnedVersion(version, projectDir);
  const cli = runner.args[0] ?? "";
  // The standards' own repository runs its own CLI; that is the same source
  // the workflow pins, so there is nothing to compare.
  if (!cli.includes("node_modules")) return null;
  const packageDir = dirname(dirname(cli));
  const appDir = resolve(packageDir, "../../..");
  if (!pinned) {
    return (
      `This clone's @dovindustries/standards can't be verified: the workflow names no version, and the package` +
      ` doesn't pin one, so the installed copy can't be proven to be the pinned release. Name the pin in` +
      ` ${WORKFLOW} or package.json, then run \`${installCommand(appDir)}\` in` +
      ` ${relative(projectDir, appDir) || "the project root"} and push again.\n`
    );
  }
  const installed = installedVersion(packageDir);
  if (!installed) {
    return (
      `This clone's installed @dovindustries/standards has no readable version, so it can't be proven to match the` +
      ` pinned v${pinned}. Run \`${installCommand(appDir)}\` in` +
      ` ${relative(projectDir, appDir) || "the project root"} to reinstall the pinned copy, then push again.\n`
    );
  }
  if (installed === pinned) return null;
  return (
    `This clone has @dovindustries/standards installed v${installed}, but the project pins` +
    ` v${pinned}, so the checks would run outdated rules. Run \`${installCommand(appDir)}\` in` +
    ` ${relative(projectDir, appDir) || "the project root"}, then push again.\n`
  );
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
 * The reason a commit on the branch gives for a change over the size limit,
 * as the large-change label does on a pull request; null when none does.
 *
 * @param {string} projectDir
 * @param {string} base
 */
function largeChangeReason(projectDir, base) {
  const log = git(projectDir, ["log", "--format=%B", `${base}..HEAD`]);
  return log.stdout?.match(/^Large-change:[ \t]*(\S.*)$/m)?.[1] ?? null;
}

/**
 * The checks CI runs, in the order and folders the shared workflow runs them:
 * the copy of the standards, the size of the change and of its Python files at
 * the repository root, then the gate in the app's folder.
 *
 * @param {GateSettings} settings
 * @param {{ projectDir: string, workDir: string, base: string, sizeExempt: boolean }} where
 * @returns {Check[]}
 */
function ciChecks(settings, { projectDir, workDir, base, sizeExempt }) {
  const options = ["--format", settings.format, "--lint", settings.lint].map((value) =>
    value.replaceAll("$BASE", base),
  );
  const changeSize = {
    name: "change size",
    args: ["change-size", "--base", base],
    cwd: projectDir,
  };
  return [
    { name: "standards up to date", args: ["--check"], cwd: projectDir },
    ...(sizeExempt ? [] : [changeSize]),
    { name: "Python file size", args: ["file-size", "--base", base], cwd: projectDir },
    { name: "gate", args: ["gate", ...options], cwd: workDir },
  ];
}

/**
 * What a failed check reported: the end of its output, where it names what failed.
 *
 * @param {string} name
 * @param {CheckResult} result
 */
function failureReport(name, result) {
  const error = result.error instanceof Error ? result.error.message : "";
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}${error}`;
  const tail = output.trimEnd().split("\n").slice(-OUTPUT_LINES).join("\n");
  const hints = fixHints(output);
  return `--- ${name} ---\n${tail}\n${hints ? `\n${hints}` : ""}`;
}

/**
 * Runs every check CI runs, for a push; returns the exit code for the hook.
 * Every check runs even after one fails, so one push shows all there is to fix.
 *
 * @param {string} projectDir
 * @param {Notice} notice
 */
export async function gateBeforePush(projectDir, notice) {
  const settings = gateSettings(projectDir);
  if (!settings) {
    notice(
      `dovindustries: no ${WORKFLOW} with a version here, so the checks did not run before this push.`,
    );
    return 0;
  }
  const workDir = resolve(projectDir, settings.folder);
  const runner = standardsRunner(workDir, projectDir);
  if (!runner) {
    process.stderr.write(
      "Push blocked: the lockfile-backed standards CLI is not installed here, so the checks cannot run. " +
        `Run \`${installCommand(projectDir)}\` in the project root, then push again.\n`,
    );
    return 2;
  }
  const outdated = outdatedInstall(runner, settings.version, projectDir);
  if (outdated) {
    process.stderr.write(`Push blocked: ${outdated}`);
    return 2;
  }
  const base = baseCommit(projectDir, settings.branch);
  const reason = largeChangeReason(projectDir, base);
  if (reason) notice(`dovindustries: change size not checked. Large-change: ${reason}`);
  const checks = ciChecks(settings, { projectDir, workDir, base, sizeExempt: Boolean(reason) });
  const failures = [];
  for (const check of checks) {
    const result = await runCheck(runner, check);
    if (result.status !== 0) failures.push(failureReport(check.name, result));
  }
  if (failures.length) {
    process.stderr.write(
      `Push blocked: a check failed.\nFix what it reports, then push again.\n\n${failures.join("\n")}`,
    );
    return 2;
  }
  notice("dovindustries: every check passed before this push.");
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
async function claudeHook(projectDir) {
  const command = readCommand();
  if (!isPush(command)) return 0;
  const skipsGitHook = /(^|\s)--no-verify\b/.test(command);
  if (gitHookRunsGate(projectDir) && !skipsGitHook) return 0;
  const status = await gateBeforePush(projectDir, claudeNotice);
  // Claude Code blocks the whole Bash command, not only its push.
  if (status === 2 && /\bgit\b[^;&|]*\bcommit\b/.test(command)) {
    process.stderr.write(
      "\nNone of this command ran, so the commit didn't happen either. Commit on its own, then push once the checks pass.\n",
    );
  }
  return status;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await (process.argv.includes("--git")
    ? gateBeforePush(process.cwd(), gitNotice)
    : claudeHook(resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd())));
}
