/**
 * Fails when a Python file a change adds or edits is over the length limit.
 * The write hook checks this as files are written; this is the push-gate
 * backstop, for files edited some other way.
 */
import { readFileSync } from "node:fs";
import { lengthProblem, MAX_PYTHON_LINES } from "../hooks/python-lines.mjs";
import { changedPythonCommand } from "./changed-python.mjs";

export const USAGE = `Usage: dovindustries-standards file-size --base <ref>

  Fails if a Python file changed between <ref> and HEAD has more than
  ${MAX_PYTHON_LINES} lines of code, not counting blank lines and comments.
`;

/** Runs the command; returns the exit status and what to print. */
export const runFileSize = changedPythonCommand({
  usage: USAGE,
  passed: "Every changed Python file is within the length limit.\n",
  check: (paths) =>
    paths.flatMap((path) => {
      const problem = lengthProblem(readFileSync(path, "utf8"));
      return problem ? [`${path}: ${problem}`] : [];
    }),
});
