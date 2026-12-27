/**
 * One short hint per rule, saying how to fix what it found, for the write hook
 * and the push hook to add after a linter's output.
 *
 * A message that names the fix gets the real fix more often than one that only
 * names the problem. Each hint points at the fix the rule is there for, and
 * rules out the shortcut that would only satisfy the number.
 */

const SPLIT_FUNCTION =
  "Split the function into smaller named steps that each do one thing. Don't join lines to fit.";
const LESS_BRANCHING =
  "Find the separate jobs this function does and move each into its own function, named for what it does. A long if/else chain can become a lookup table. Don't split at an arbitrary point just to lower the number. See .dovindustries/checklists/dovindustries-code-smells-checklist.md.";
const NO_DEBUG_OUTPUT =
  "Remove the debug output, or use the project's logger. console.warn and console.error are allowed.";
const IMPORT_CYCLE =
  "These modules import each other. Move what both need into a third module that both import.";
const PYTHON_IMPORT_CYCLE =
  "These modules import each other. Move what both need into a third module that both import. Moving the import inside a function only hides the circle. One that only type hints need goes under `if TYPE_CHECKING:`.";
const TYPE_HINT =
  "Give it the real type, not Any. For a value the function only passes on, use object.";
const DELETE_UNUSED = "Delete it. If it has to stay, start its name with an underscore.";
const EXPLAIN_SILENCED =
  "Fix the problem instead. If it truly can't be fixed, name the check and write the reason next to it.";

/** @type {Array<[string, string]>} Rule id, then how to fix what it found. */
const HINTS = [
  [
    "max-lines",
    "Split the file by responsibility: move each separate job into its own module. Don't delete comments or blank lines to fit.",
  ],
  ["max-lines-per-function", SPLIT_FUNCTION],
  ["PLR0915", SPLIT_FUNCTION],
  ["complexity", LESS_BRANCHING],
  ["C901", LESS_BRANCHING],
  ["no-console", NO_DEBUG_OUTPUT],
  ["T201", "Remove the debug print, or use the logging module."],
  [
    "@typescript-eslint/no-explicit-any",
    "Give it a real type. For data from outside the program, use unknown and check it before use.",
  ],
  ["@typescript-eslint/no-unused-vars", DELETE_UNUSED],
  ["F401", "Delete the unused import."],
  ["F841", DELETE_UNUSED],
  ["ERA001", "Delete the commented-out code; git keeps the old version."],
  ["import/no-cycle", IMPORT_CYCLE],
  ["import-x/no-cycle", IMPORT_CYCLE],
  ["dovindustries/explain-silenced-checks", EXPLAIN_SILENCED],
  ["@typescript-eslint/ban-ts-comment", EXPLAIN_SILENCED],
  ["PGH003", EXPLAIN_SILENCED],
  ["PGH004", EXPLAIN_SILENCED],
  ["RUF100", "Delete the noqa comment: it no longer silences anything."],
  ["new circular import", PYTHON_IMPORT_CYCLE],
  ["ANN001", TYPE_HINT],
  ["ANN201", TYPE_HINT],
  ["ANN202", TYPE_HINT],
  ["BLE001", "Catch only the errors you expect and can handle; let the rest reach the caller."],
  ["S110", "Handle the error, or let it reach the caller. Don't swallow it silently."],
];

/** @param {string} id */
const escape = (id) => id.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/**
 * The hints for the rules that fired in a linter's output, each once, under a
 * "How to fix:" heading; "" when none of them fired.
 *
 * @param {string} output
 */
export function fixHints(output) {
  const fired = HINTS.filter(([id]) =>
    new RegExp(`(^|[\\s(])${escape(id)}(?![\\w/-])`, "m").test(output),
  );
  return fired.length
    ? `How to fix:\n${fired.map(([id, hint]) => `- ${id}: ${hint}`).join("\n")}\n`
    : "";
}
