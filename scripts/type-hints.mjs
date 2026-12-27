/**
 * Fails when a Python file a change adds or edits has a function without type
 * hints: without them the type checker has nothing to check its callers
 * against. The write hook checks this as files are written; this is the
 * push-gate backstop, for files edited some other way.
 */
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { foldersUp, hasRuffConfig } from "../hooks/nearest-config.mjs";
import { isPythonTest, TYPE_HINT_ARGS } from "../hooks/python-types.mjs";
import { changedPythonCommand } from "./changed-python.mjs";
import { python } from "./run-gate.mjs";

export const USAGE = `Usage: dovindustries-standards type-hints --base <ref>

  Fails if a Python file changed between <ref> and HEAD has a function without
  type hints on its parameters and on what it returns. Tests are left out, and
  so are files where the project doesn't use Ruff, which does the checking.
`;

/** Files named in one command, since Windows limits how long a command can be. */
const BATCH = 200;

/** @param {string} path Where Ruff is set up for a file that isn't a test. */
const needsTypeHints = (path) =>
  !isPythonTest(path) && foldersUp(resolve(path), process.cwd()).some(hasRuffConfig);

/**
 * What Ruff reports for the files, or why it didn't run; "" when all is well.
 *
 * @param {string[]} paths
 */
function missingTypeHints(paths) {
  const args = ["-m", "ruff", ...TYPE_HINT_ARGS, "--", ...paths];
  const ruff = spawnSync(python(), args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (ruff.status === 0) return "";
  // Ruff prints what it found; without that, it is Ruff that failed.
  return ruff.stdout?.trim() || `could not run Ruff: ${ruff.error?.message ?? ruff.stderr.trim()}`;
}

/** Runs the command; returns the exit status and what to print. */
export const runTypeHints = changedPythonCommand({
  usage: USAGE,
  passed: "Every function in the changed Python files has type hints.\n",
  check: (changed) => {
    const paths = changed.filter(needsTypeHints);
    const batches = Array.from({ length: Math.ceil(paths.length / BATCH) }, (_, i) =>
      paths.slice(i * BATCH, (i + 1) * BATCH),
    );
    return batches.map(missingTypeHints).filter(Boolean);
  },
});
