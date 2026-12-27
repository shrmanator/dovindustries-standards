/**
 * Fails when a Python file a change adds or edits has a function without type
 * hints: without them the type checker has nothing to check its callers
 * against. The write hook checks this as files are written; this is the
 * push-gate backstop, for files edited some other way.
 */
import { isPythonTest, TYPE_HINT_ARGS } from "../hooks/python-types.mjs";
import { changedPythonCommand } from "./changed-python.mjs";
import { runRuff, usesRuff } from "./ruff.mjs";

export const USAGE = `Usage: dovindustries-standards type-hints --base <ref>

  Fails if a Python file changed between <ref> and HEAD has a function without
  type hints on its parameters and on what it returns. Tests are left out, and
  so are files where the project doesn't use Ruff, which does the checking.
`;

/** Files named in one command, since Windows limits how long a command can be. */
const BATCH = 200;

/** Runs the command; returns the exit status and what to print. */
export const runTypeHints = changedPythonCommand({
  usage: USAGE,
  passed: "Every function in the changed Python files has type hints.\n",
  check: (changed) => {
    const paths = changed.filter((path) => !isPythonTest(path) && usesRuff(path));
    const batches = Array.from({ length: Math.ceil(paths.length / BATCH) }, (_, i) =>
      paths.slice(i * BATCH, (i + 1) * BATCH),
    );
    return batches.flatMap((batch) => {
      const ruff = runRuff([...TYPE_HINT_ARGS, "--", ...batch]);
      return ruff.passed ? [] : [ruff.output || ruff.failure];
    });
  },
});
