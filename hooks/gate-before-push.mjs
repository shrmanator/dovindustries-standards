#!/usr/bin/env node
/**
 * Runs every standards check before a push, and blocks the push when one
 * fails: the standards are up to date, the change and its Python files are
 * within the size limits, and the gate passes. By default it runs at the
 * repository root with `format:check`, `lint`, and the remote's default
 * branch as $BASE; an optional `dovindustries.json` overrides those for
 * subfolders or custom scripts. A commit line `Large-change: <reason>` skips
 * the change-size limit.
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
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fixHints } from "./fix-hints.mjs";
import {
  gateSettings,
  git,
  INSTALLED_CLI,
  installCommand,
  nestedProject,
  outdatedInstall,
  STANDARDS_PKG,
} from "./gate-config.mjs";
import { runCheck } from "./run-check.mjs";

const OUTPUT_LINES = 80;

/** @typedef {import("./gate-config.mjs").GateSettings} GateSettings */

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
 * The commit the branch started from, to compare changes against: where it
 * left the remote's branch, else the commit before HEAD, else HEAD itself in a
 * repository's first commit, which has nothing before it to compare with.
 *
 * @param {string} projectDir
 * @param {string} branch
 */
function baseCommit(projectDir, branch) {
  const base = git(projectDir, ["merge-base", "HEAD", `origin/${branch}`]);
  if (base.status === 0) return base.stdout.trim();
  // A commit id, never "HEAD~1": a $BASE script takes plain words only.
  const previous = git(projectDir, ["rev-parse", "--verify", "--quiet", "HEAD~1"]);
  return (previous.status === 0 ? previous : git(projectDir, ["rev-parse", "HEAD"])).stdout.trim();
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
    return name === STANDARDS_PKG ? join(projectDir, "scripts/cli.mjs") : null;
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
 * The reason a commit on the branch gives for a change over the size limit;
 * null when none does.
 *
 * @param {string} projectDir
 * @param {string} base
 */
function largeChangeReason(projectDir, base) {
  const log = git(projectDir, ["log", "--format=%B", `${base}..HEAD`]);
  return log.stdout?.match(/^Large-change:[ \t]*(\S.*)$/m)?.[1] ?? null;
}

/**
 * The checks run on every push, at the repository root then the gate in the
 * app's folder.
 *
 * @param {GateSettings} settings
 * @param {{ projectDir: string, workDir: string, base: string, sizeExempt: boolean }} where
 * @returns {Check[]}
 */
function pushChecks(settings, { projectDir, workDir, base, sizeExempt }) {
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
 * What the push checks need, or why they can't run: a reason that blocks the
 * push, or null for a folder with no project to check.
 *
 * @param {string} projectDir
 * @returns {{ settings: GateSettings, workDir: string, runner: Runner } | { blocked: string } | null}
 */
function readiness(projectDir) {
  const settings = gateSettings(projectDir);
  const nested = settings ? null : nestedProject(projectDir);
  if (nested) {
    return {
      blocked:
        `the project in ${nested}/ has no checks, because the push check looks at the` +
        ` repository root. Add dovindustries.json at the root with` +
        ` {"workingDirectory": "${nested}"}, then push again.\n`,
    };
  }
  if (!settings) return null;
  if ("error" in settings) return { blocked: `${settings.error}\n` };
  const workDir = resolve(projectDir, settings.folder);
  const runner = standardsRunner(workDir, projectDir);
  if (!runner) {
    return {
      blocked:
        "the standards aren't installed in this clone, so the checks cannot run. " +
        `Run \`${installCommand(projectDir)}\` in the project root, then push again.\n`,
    };
  }
  const outdated = outdatedInstall(runner.args[0] ?? "", projectDir);
  return outdated ? { blocked: outdated } : { settings, workDir, runner };
}

/**
 * Runs every standards check before a push; returns the exit code for the hook.
 * Every check runs even after one fails, so one push shows all there is to fix.
 *
 * @param {string} projectDir
 * @param {Notice} notice
 */
export async function gateBeforePush(projectDir, notice) {
  const ready = readiness(projectDir);
  if (!ready) {
    notice(
      "dovindustries: no package.json, Python config, or dovindustries.json here, so the checks did not run before this push.",
    );
    return 0;
  }
  if ("blocked" in ready) {
    process.stderr.write(`Push blocked: ${ready.blocked}`);
    return 2;
  }
  const { settings, workDir, runner } = ready;
  const base = baseCommit(projectDir, settings.branch);
  const reason = largeChangeReason(projectDir, base);
  if (reason) notice(`dovindustries: change size not checked. Large-change: ${reason}`);
  const checks = pushChecks(settings, { projectDir, workDir, base, sizeExempt: Boolean(reason) });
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
