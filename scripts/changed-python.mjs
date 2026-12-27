/**
 * What the commands that check a change's Python files share: their one
 * argument, and which files the change adds or edits. Only those are checked,
 * so an old file blocks nothing until someone edits it.
 */
import { spawnSync } from "node:child_process";

/**
 * Python files added, edited or renamed between `base` and HEAD.
 *
 * @param {string} base
 * @returns {{ paths: string[], error?: undefined } | { error: string }}
 */
function changedPythonFiles(base) {
  const args = ["diff", "--name-only", "-z", "--diff-filter=ACMR", `${base}...HEAD`];
  const diff = spawnSync("git", args, { encoding: "utf8" });
  if (diff.error) return { error: `could not run git (${diff.error.message})` };
  if (diff.status !== 0) return { error: diff.stderr.trim() || "git diff failed" };
  const paths = diff.stdout.split("\0").filter((path) => path.endsWith(".py"));
  return { paths };
}

/**
 * A command that takes `--base <ref>` and fails with what `check` finds wrong
 * in the Python files changed since.
 *
 * @param {{ usage: string, passed: string,
 *   check: (paths: string[], base: string) => string[] }} command
 * @returns {(args: string[]) => { status: number, stdout?: string, stderr?: string }}
 */
export function changedPythonCommand({ usage, passed, check }) {
  return (args) => {
    if (args[0] === "--help") return { status: 0, stdout: usage };
    if (args.length !== 2 || args[0] !== "--base" || args[1].startsWith("--")) {
      return { status: 1, stderr: `expected --base <ref>\n\n${usage}` };
    }
    const changed = changedPythonFiles(args[1]);
    if (changed.error !== undefined) return { status: 1, stderr: `${changed.error}\n` };
    const problems = check(changed.paths, args[1]);
    if (problems.length) return { status: 1, stderr: `${problems.join("\n")}\n` };
    return { status: 0, stdout: passed };
  };
}
