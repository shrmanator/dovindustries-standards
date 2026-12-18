/**
 * Fails when a Python file a change adds or edits is over the length limit.
 * The write hook checks this as files are written; this is the push-gate
 * backstop, for files edited some other way. Only changed files are checked, so
 * an existing long file blocks nothing until someone edits it.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { lengthProblem, MAX_PYTHON_LINES } from "../hooks/python-lines.mjs";

export const USAGE = `Usage: dovindustries-standards file-size --base <ref>

  Fails if a Python file changed between <ref> and HEAD has more than
  ${MAX_PYTHON_LINES} lines of code, not counting blank lines and comments.
`;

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
 * Runs the command; returns the exit status and what to print.
 *
 * @param {string[]} args
 * @returns {{ status: number, stdout?: string, stderr?: string }}
 */
export function runFileSize(args) {
  if (args[0] === "--help") return { status: 0, stdout: USAGE };
  if (args.length !== 2 || args[0] !== "--base" || args[1].startsWith("--")) {
    return { status: 1, stderr: `expected --base <ref>\n\n${USAGE}` };
  }
  const changed = changedPythonFiles(args[1]);
  if (changed.error !== undefined) return { status: 1, stderr: `${changed.error}\n` };
  const problems = changed.paths.flatMap((path) => {
    const problem = lengthProblem(readFileSync(path, "utf8"));
    return problem ? [`${path}: ${problem}`] : [];
  });
  if (problems.length) return { status: 1, stderr: `${problems.join("\n")}\n` };
  return { status: 0, stdout: "Every changed Python file is within the length limit.\n" };
}
