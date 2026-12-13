import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { runScript, tempProject } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";

/** A synced project, so --check can only fail on the gate. */
function syncedProject(marker, files = {}) {
  const project = tempProject(marker);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(project, name), text);
  assert.equal(runScript(CLI, [project]).status, 0);
  return project;
}

const scripts = (names) =>
  JSON.stringify({ scripts: Object.fromEntries(names.map((name) => [name, "x"])) });

describe("quality gate", () => {
  test("--check names each missing npm script and says what to do", () => {
    const project = syncedProject("package.json", { "package.json": scripts(["test"]) });
    const result = runScript(CLI, ["--check", project]);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /no "format:check" script/);
    assert.match(result.stderr, /no "lint" script/);
    assert.doesNotMatch(result.stderr, /no "test" script/);
    assert.match(result.stderr, /Add the missing checks/);
    assert.doesNotMatch(result.stderr, /To update, run/);
  });

  test("a TypeScript project also needs a typecheck script", () => {
    const project = syncedProject("package.json", { "tsconfig.json": "{}" });

    assert.match(runScript(CLI, ["--check", project]).stderr, /no "typecheck" script/);
    writeFileSync(
      join(project, "package.json"),
      scripts(["format:check", "lint", "test", "typecheck"]),
    );
    assert.equal(runScript(CLI, ["--check", project]).status, 0);
  });

  test("a Python project needs Ruff, a type checker and tests", () => {
    const project = syncedProject("pyproject.toml", { "pyproject.toml": "[project]\n" });
    const result = runScript(CLI, ["--check", project]);

    assert.match(result.stderr, /no Ruff config/);
    assert.match(result.stderr, /no type checker config/);
    assert.match(result.stderr, /no tests/);
    writeFileSync(join(project, "ruff.toml"), "");
    writeFileSync(join(project, "pyrightconfig.json"), "{}");
    mkdirSync(join(project, "tests"));
    assert.equal(runScript(CLI, ["--check", project]).status, 0);
  });

  test("mypy must check functions without type hints", () => {
    const base = "[tool.ruff]\n\n[tool.pytest.ini_options]\n\n";
    const gate = (pyproject, files = {}) =>
      runScript(CLI, [
        "--check",
        syncedProject("pyproject.toml", { "pyproject.toml": base + pyproject, ...files }),
      ]);

    assert.match(gate("[tool.mypy]\npython_version = 3.12\n").stderr, /check_untyped_defs/);
    assert.match(
      gate("[tool.mypy]\n\n[tool.other]\ncheck_untyped_defs = true\n").stderr,
      /check_untyped_defs/,
    );
    assert.equal(gate("[tool.mypy]\ncheck_untyped_defs = true\n").status, 0);
    assert.equal(gate("[tool.mypy]\nstrict = true\n").status, 0);
    assert.equal(gate("", { "mypy.ini": "[mypy]\ncheck_untyped_defs = True\n" }).status, 0);
    assert.equal(gate("", { "setup.cfg": "[mypy]\nstrict = true\n" }).status, 0);
    assert.match(gate("", { "mypy.ini": "[mypy]\n" }).stderr, /check_untyped_defs/);
  });

  test("an unreadable package.json counts as having no scripts, without crashing", () => {
    const project = syncedProject("package.json", { "package.json": "not json" });
    const result = runScript(CLI, ["--check", project]);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /no "lint" script/);
  });

  test("sync copies the standards anyway and lists what is still to do", () => {
    const project = tempProject();
    writeFileSync(join(project, "package.json"), "{}");
    const result = runScript(CLI, [project]);

    assert.equal(result.status, 0);
    assert.match(result.stdout, /Still to do:\n.*no "format:check" script/);
  });
});
