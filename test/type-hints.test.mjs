import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { git, hasRuff, REPO_ROOT, repoWithChange, runScript, tempDir, write } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";
const options = { skip: !hasRuff && "no Ruff" };
const RUFF = { "ruff.toml": readFileSync(join(REPO_ROOT, "ruff/ruff.toml"), "utf8") };
const UNTYPED = "def double(x):\n    return x * 2\n";
const TYPED = "def double(x: int) -> int:\n    return x * 2\n";

/** Runs `type-hints --base base` on a change that adds `files` to a Python project. */
function typeHints(files, before = {}, env = {}) {
  const repo = repoWithChange(files, { ...RUFF, ...before });
  return runScript(CLI, ["type-hints", "--base", "base"], { cwd: repo, env });
}

describe("type-hints", options, () => {
  test("fails on a changed file's function without them, and names it", () => {
    const result = typeHints({ "app/new.py": UNTYPED });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /app[/\\]new\.py:1:12: ANN001 .*`x`/);
    assert.match(result.stderr, /app[/\\]new\.py:1:5: ANN201 .*`double`/);
  });

  test("passes typed functions, and ones that return nothing without saying so", () => {
    const source = [
      TYPED,
      "def show(x: int):\n    double(x)\n",
      "class Box:\n    def __init__(self, x: int):\n        self.x = x\n",
    ].join("\n\n");
    const result = typeHints({ "app/new.py": source });

    assert.equal(result.status, 0, result.stderr);
  });

  test("covers all of a file the change touches, and none of the rest", () => {
    const before = { "app/old.py": UNTYPED, "app/other.py": UNTYPED };
    const result = typeHints({ "app/old.py": `X = 1\n\n\n${UNTYPED}` }, before);

    assert.match(result.stderr, /app[/\\]old\.py:4/);
    assert.doesNotMatch(result.stderr, /other\.py/);
  });

  test("leaves tests alone, whose fixtures come without types", () => {
    const paths = ["tests/helpers.py", "app/test_app.py", "app/app_test.py", "app/conftest.py"];
    const result = typeHints(Object.fromEntries(paths.map((path) => [path, UNTYPED])));

    assert.equal(result.status, 0, result.stderr);
    // A name that only looks like one is still checked.
    assert.equal(typeHints({ "app/latest_test_results.py": UNTYPED }).status, 1);
  });

  test("honours the project's own exceptions", () => {
    const silenced = "def double(x):  # noqa: ANN001, ANN201  the vendor passes anything\n";
    assert.equal(typeHints({ "app/new.py": `${silenced}    return x * 2\n` }).status, 0);

    const shared = RUFF["ruff.toml"];
    for (const ruff of [
      `${shared}\n[lint.per-file-ignores]\n"app/gen/**" = ["ANN"]\n`,
      `extend-exclude = ["app/gen"]\n${shared}`,
    ]) {
      const result = typeHints({ "app/gen/new.py": UNTYPED }, { "ruff.toml": ruff });
      assert.equal(result.status, 0, result.stderr);
    }
  });

  test("skips a Python file where the project doesn't use Ruff", () => {
    const repo = repoWithChange({ "tools/one.py": UNTYPED });
    const result = runScript(CLI, ["type-hints", "--base", "base"], { cwd: repo });
    assert.equal(result.status, 0, result.stderr);
  });

  test("checks every file of a large change", () => {
    const files = Object.fromEntries(
      Array.from({ length: 450 }, (_, i) => [`app/m${i}.py`, i === 449 ? UNTYPED : TYPED]),
    );
    const result = typeHints(files);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /m449\.py/);
  });
});

describe("type-hints, when it can't check", () => {
  test("fails when Ruff doesn't run, rather than passing", () => {
    const env = { VIRTUAL_ENV: join(tempDir(), "missing") };
    const result = typeHints({ "app/new.py": TYPED }, {}, env);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /could not run Ruff/);
  });

  test("rejects missing arguments and a base git does not know", () => {
    assert.match(runScript(CLI, ["type-hints"]).stderr, /expected --base <ref>/);
    const repo = tempDir();
    write(repo, { "a.py": TYPED });
    git(repo, "init", "-q");
    const result = runScript(CLI, ["type-hints", "--base", "no-such-ref"], { cwd: repo });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no-such-ref/);
  });
});
