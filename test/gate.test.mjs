import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { gateProblems } from "../scripts/gate.mjs";
import { runScript, tempDir } from "./helpers.mjs";

/** The gate problems of a folder holding `files`. */
function problemsWith(files) {
  const project = tempDir();
  for (const [name, text] of Object.entries(files)) writeFileSync(join(project, name), text);
  return gateProblems(project).join("\n");
}

const scripts = (names) =>
  JSON.stringify({ scripts: Object.fromEntries(names.map((name) => [name, "x"])) });

describe("quality gate completeness", () => {
  test("names each missing npm script", () => {
    const problems = problemsWith({ "package.json": scripts(["test"]) });

    assert.match(problems, /no "format:check" script/);
    assert.match(problems, /no "lint" script/);
    assert.doesNotMatch(problems, /no "test" script/);
  });

  test("a TypeScript project also needs a typecheck script", () => {
    const tsconfig = { "tsconfig.json": "{}" };

    assert.match(
      problemsWith({ ...tsconfig, "package.json": scripts(["format:check", "lint", "test"]) }),
      /no "typecheck" script/,
    );
    assert.equal(
      problemsWith({
        ...tsconfig,
        "package.json": scripts(["format:check", "lint", "test", "typecheck"]),
      }),
      "",
    );
  });

  test("a Python project needs Ruff, a type checker and tests", () => {
    const problems = problemsWith({ "pyproject.toml": "[project]\n" });

    assert.match(problems, /no Ruff config/);
    assert.match(problems, /no type checker config/);
    assert.match(problems, /no tests/);
    const project = tempDir();
    writeFileSync(join(project, "pyproject.toml"), "[project]\n");
    writeFileSync(join(project, "ruff.toml"), "");
    writeFileSync(join(project, "pyrightconfig.json"), "{}");
    mkdirSync(join(project, "tests"));
    assert.deepEqual(gateProblems(project), []);
  });

  test("a package.json that only installs the standards leaves a Python project Python", () => {
    const problems = problemsWith({
      "pyproject.toml": "[project]\n",
      "package.json": JSON.stringify({
        devDependencies: { "@dovindustries/standards": "github:x/y#v1.0.0" },
      }),
    });

    assert.match(problems, /no Ruff config/);
    assert.doesNotMatch(problems, /package\.json/);
  });

  test("mypy must check functions without type hints", () => {
    const base = "[tool.ruff]\n\n[tool.pytest.ini_options]\n\n";
    const gate = (pyproject, files = {}) =>
      problemsWith({ "pyproject.toml": base + pyproject, ...files });

    assert.match(gate("[tool.mypy]\npython_version = 3.12\n"), /check_untyped_defs/);
    assert.match(
      gate("[tool.mypy]\n\n[tool.other]\ncheck_untyped_defs = true\n"),
      /check_untyped_defs/,
    );
    assert.equal(gate("[tool.mypy]\ncheck_untyped_defs = true\n"), "");
    assert.equal(gate("[tool.mypy]\nstrict = true\n"), "");
    assert.equal(gate("", { "mypy.ini": "[mypy]\ncheck_untyped_defs = True\n" }), "");
    assert.equal(gate("", { "setup.cfg": "[mypy]\nstrict = true\n" }), "");
    assert.match(gate("", { "mypy.ini": "[mypy]\n" }), /check_untyped_defs/);
  });

  test("an unreadable package.json counts as having no scripts, without crashing", () => {
    assert.match(problemsWith({ "package.json": "not json" }), /no "lint" script/);
  });
});

describe("sync and --check leave the gate to the gate command", () => {
  test("a folder with an incomplete gate still syncs and passes --check", () => {
    const project = tempDir();
    writeFileSync(join(project, "package.json"), "{}");

    const sync = runScript("scripts/cli.mjs", [project]);

    assert.equal(sync.status, 0);
    assert.doesNotMatch(sync.stdout, /script/);
    assert.equal(runScript("scripts/cli.mjs", ["--check", project]).status, 0);
  });
});

describe("a package.json beside Python", () => {
  test("counts as JavaScript only with signs of JavaScript code", () => {
    const python = { "pyproject.toml": "[project]\n" };
    const standards = { "@dovindustries/standards": "github:x/y#v1.0.0" };
    const withPackage = (manifest) =>
      problemsWith({ ...python, "package.json": JSON.stringify(manifest) });

    const gateScript = { scripts: { gate: "dovindustries-standards gate" } };
    assert.doesNotMatch(
      withPackage({ ...gateScript, devDependencies: standards }),
      /package\.json/,
    );
    assert.match(
      withPackage({ scripts: { lint: "eslint ." }, devDependencies: standards }),
      /package\.json/,
    );
    assert.match(
      withPackage({ dependencies: { react: "1.0.0" }, devDependencies: standards }),
      /package\.json/,
    );
    assert.match(withPackage({ scripts: { typecheck: "tsc" } }), /package\.json/);
    // An npm tool for the Python code doesn't make it a JavaScript project.
    assert.doesNotMatch(
      withPackage({ devDependencies: { ...standards, pyright: "1.0.0" } }),
      /package\.json/,
    );
  });
});
