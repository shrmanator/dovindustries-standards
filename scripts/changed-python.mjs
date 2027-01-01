/**
 * What the commands that check a change's Python files share: which files the
 * change adds or edits. Only those are checked, so an old file blocks nothing
 * until someone edits it.
 */
import { spawnSync } from "node:child_process";
import { baseCommand } from "./base-command.mjs";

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
 */
export const changedPythonCommand = ({ usage, passed, check }) =>
  baseCommand({
    usage,
    run: (base) => {
      const changed = changedPythonFiles(base);
      if (changed.error !== undefined) return { status: 1, stderr: `${changed.error}\n` };
      const problems = check(changed.paths, base);
      if (problems.length) return { status: 1, stderr: `${problems.join("\n")}\n` };
      return { status: 0, stdout: passed };
    },
  });
