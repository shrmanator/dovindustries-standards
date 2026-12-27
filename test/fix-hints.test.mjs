import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, test } from "node:test";
import { fixHints } from "../hooks/fix-hints.mjs";

describe("fix hints", () => {
  test("names the fix for each rule that fired, in ESLint's and Ruff's output", () => {
    const eslint =
      "  3:7  error  Unexpected any. Specify a different type  @typescript-eslint/no-explicit-any";
    const ruff = "app.py:1:1: T201 `print` found";

    assert.match(fixHints(eslint), /no-explicit-any: Give it a real type/);
    assert.match(fixHints(ruff), /T201: Remove the debug print, or use the logging module/);
    assert.match(fixHints("app.py:1:5: ANN201 Missing return type"), /ANN201: .*not Any/);
    assert.match(
      fixHints("dovindustries-standards import-cycles: new circular import: a.py -> b.py -> a.py"),
      /new circular import: .*third module.*TYPE_CHECKING/,
    );
  });

  test("doesn't talk of circles when the check for them couldn't run", () => {
    assert.equal(fixHints("dovindustries-standards import-cycles: could not run Ruff: x"), "");
  });

  test("for complexity, asks for a split by job, not one that only lowers the number", () => {
    const hint = fixHints("4:1 error Function 'run' has a complexity of 12  complexity");

    assert.match(hint, /separate jobs/);
    assert.match(hint, /Don't split at an arbitrary point/);
    assert.match(hint, /\.dovindustries\/checklists\/dovindustries-code-smells-checklist\.md/);
    assert.ok(
      existsSync(
        new URL(
          "../.dovindustries/checklists/dovindustries-code-smells-checklist.md",
          import.meta.url,
        ),
      ),
      "the checklist it points to is synced",
    );
  });

  test("gives each hint once, however often its rule fired", () => {
    const output = "1:1 error x  max-lines-per-function\n9:1 error y  max-lines-per-function";

    assert.equal(fixHints(output).match(/max-lines-per-function:/g)?.length, 1);
  });

  test("tells files and functions apart", () => {
    assert.doesNotMatch(fixHints("1:1 error too long  max-lines-per-function"), /^- max-lines:/m);
  });

  test("says nothing when no rule it knows fired", () => {
    assert.equal(fixHints("1:1 error something  some-other-rule"), "");
  });
});
