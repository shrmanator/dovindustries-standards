import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { git, repoWithChange, runScript } from "./helpers.mjs";

const lines = (count) => "export const a = 1;\n".repeat(count);

const changeTests = (repo, ...args) =>
  runScript("scripts/cli.mjs", ["change-tests", ...args], { cwd: repo });
/** Whether change-tests passes a change that adds these files. */
const passes = (after, before) =>
  changeTests(repoWithChange(after, before), "--base", "base").status === 0;

describe("change-tests", () => {
  test("asks for a test from 100 new lines of app code, and names where they are", () => {
    assert.ok(passes({ "src/a.ts": lines(99) }));

    const { status, stderr } = changeTests(
      repoWithChange({ "src/a.ts": lines(70), "app/b.py": lines(30) }),
      "--base",
      "base",
    );

    assert.equal(status, 1);
    assert.match(stderr, /100 new lines of app code and no test/);
    assert.match(stderr, /\+70 {2}src\/a\.ts\n\s+\+30 {2}app\/b\.py/);
    assert.match(stderr, /No-test: <reason>/);
  });

  test("passes when the change adds to a test, wherever projects keep theirs", () => {
    for (const path of [
      "src/a.test.ts",
      "src/a.spec.tsx",
      "src/__tests__/a.js",
      "e2e/buy.ts",
      "tests/test_prices.py",
      "app/prices_test.py",
      "supabase/tests/prices.sql",
    ]) {
      assert.ok(passes({ "src/a.ts": lines(100), [path]: "one line\n" }), path);
    }
  });

  test("doesn't count a deleted test, or a name that only resembles one", () => {
    const repo = repoWithChange({ "src/a.ts": lines(100) }, { "src/a.test.ts": lines(5) });
    rmSync(join(repo, "src/a.test.ts"));
    git(repo, "commit", "-qam", "delete the test");

    assert.equal(changeTests(repo, "--base", "base").status, 1);
    assert.ok(!passes({ "src/a.ts": lines(100), "src/latest/contest.ts": "x\n" }));
  });

  test("counts only new app code: no removals, data, docs, types or generated files", () => {
    assert.ok(passes({ "a.ts": lines(1) }, { "a.ts": lines(500) }));
    assert.ok(
      passes({
        "data/prices.json": lines(500),
        "docs/guide.md": lines(500),
        "env.d.ts": lines(500),
        ".gitattributes": "db/types.ts linguist-generated\n",
        "db/types.ts": lines(500),
      }),
    );
  });

  test("rejects missing options, and reports a base git does not know", () => {
    const repo = repoWithChange({ "a.ts": lines(1) });

    assert.match(changeTests(repo).stderr, /expected --base <ref>/);
    assert.equal(changeTests(repo, "--base", "nowhere").status, 1);
    assert.match(changeTests(repo, "--help").stdout, /standards change-tests/);
  });
});
