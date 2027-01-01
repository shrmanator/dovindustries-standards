/**
 * Fails when a change adds a fair amount of app code and nothing to a test.
 * Coverage can't show this: it says what the old tests run, not whether
 * anything checks the new code.
 */
import { isPythonTest } from "../hooks/python-types.mjs";
import { baseCommand } from "./base-command.mjs";
import { measure } from "./change-size.mjs";

/** The fewest new lines of app code that need a test. */
export const TESTS_FROM = 100;
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|py)$/;
const TYPES_ONLY = /\.d\.[cm]?ts$/;
/** The folders and file names JavaScript's test runners look for. */
const JAVASCRIPT_TEST = /(?:^|\/)(?:__tests__|tests?|e2e|cypress)\/|[._](?:test|spec|cy)\.\w+$/;

export const USAGE = `Usage: dovindustries-standards change-tests --base <ref>

  Fails if the change from <ref> to HEAD adds ${TESTS_FROM} or more lines of app code
  (JavaScript, TypeScript or Python) and adds to no test. Files marked
  linguist-generated in .gitattributes are not counted.
`;

/** @param {string} path */
const isTest = (path) => JAVASCRIPT_TEST.test(path) || isPythonTest(path);
/** @param {string} path */
const isAppCode = (path) => CODE.test(path) && !TYPES_ONLY.test(path) && !isTest(path);

/** Runs the command; returns the exit status and what to print. */
export const runChangeTests = baseCommand({
  usage: USAGE,
  run: (base) => {
    const size = measure(base);
    if (size.error !== undefined) return { status: 1, stderr: `${size.error}\n` };
    const grown = size.counted.filter(({ added }) => added > 0);
    const code = grown.filter(({ path }) => isAppCode(path)).sort((a, b) => b.added - a.added);
    const added = code.reduce((sum, file) => sum + file.added, 0);
    if (added < TESTS_FROM)
      return { status: 0, stdout: "Too little new app code to need a test.\n" };
    if (grown.some(({ path }) => isTest(path))) {
      return { status: 0, stdout: "The change adds to a test.\n" };
    }
    const files = code.slice(0, 5).map((file) => `  +${file.added}  ${file.path}`);
    return {
      status: 1,
      stderr:
        `${added} new lines of app code and no test. Most of it:\n${files.join("\n")}\n\n` +
        "Add a test that fails without this change. Where a test could prove nothing, such as" +
        " for code that only moved, say why in a `No-test: <reason>` line in a commit message." +
        " Mark generated files linguist-generated in .gitattributes.\n",
    };
  },
});
