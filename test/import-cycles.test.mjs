import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { git, hasRuff, repoWithChange, runScript, tempDir, write } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";
const options = { skip: !hasRuff && "no Ruff" };
/** A project that uses Ruff, whose modules are in the package `app`. */
const PROJECT = { "ruff.toml": "line-length = 100\n", "app/__init__.py": "" };
/** Two modules that import each other. */
const CIRCLE = { "app/a.py": "from app import b\n", "app/b.py": "from app import a\n" };

const run = (repo, env = {}) =>
  runScript(CLI, ["import-cycles", "--base", "base"], { cwd: repo, env });
/** Runs `import-cycles --base base` on a change that turns `before` into `after`. */
const importCycles = (after, before = {}) => run(repoWithChange(after, { ...PROJECT, ...before }));

describe("import-cycles", options, () => {
  test("fails on an import that closes a circle, and shows the way round", () => {
    const before = {
      "app/a.py": "from app import b\n",
      "app/b.py": "import app.c\n",
      "app/c.py": "",
    };
    const result = importCycles({ "app/c.py": "from . import a\n" }, before);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /app\/c\.py -> app\/a\.py -> app\/b\.py -> app\/c\.py/);
  });

  test("says a circle once, however many of its imports are new", () => {
    const { stderr } = importCycles(CIRCLE);
    assert.equal(stderr.match(/ -> /g)?.length, 2, stderr);
  });

  test("counts an import inside a function, which only hides the circle", () => {
    const inside = "def load() -> object:\n    from app import a\n\n    return a\n";
    assert.match(importCycles({ ...CIRCLE, "app/b.py": inside }).stderr, / -> app\/b\.py/);
  });

  test("doesn't count an import only type hints need, however that is written", () => {
    for (const [setup, condition] of [
      ["from typing import TYPE_CHECKING", "TYPE_CHECKING"],
      ["import typing as t", "t.TYPE_CHECKING"],
    ]) {
      const typing = `${setup}\n\nif ${condition}:\n    from app import a\n`;
      const result = importCycles({ ...CIRCLE, "app/b.py": typing });
      assert.equal(result.status, 0, `${condition}: ${result.stderr}`);
    }
  });

  test("doesn't count a stub, which never runs, but sees past one to the module", () => {
    const stub = {
      "app/a.py": "from app import native\n",
      "app/native.pyi": "from app import a\n",
    };
    const result = importCycles(stub);
    assert.equal(result.status, 0, result.stderr);

    assert.match(importCycles({ ...CIRCLE, "app/b.pyi": "" }).stderr, /new circular import/);
  });

  test("honours the files the project's Ruff config leaves out, as an accepted circle", () => {
    const config = '[analyze]\nexclude = ["app/b.py"] # The plugin list needs its plugins.\n';
    const result = importCycles({ ...CIRCLE, "ruff.toml": config });
    assert.equal(result.status, 0, result.stderr);
  });

  test("leaves a circle that was already there to whoever breaks it up", () => {
    const edited = importCycles({ "app/a.py": "from app import b\n\nX = b\n" }, CIRCLE);
    assert.equal(edited.status, 0, edited.stderr);

    // A new import into it is a new circular import.
    const before = { ...CIRCLE, "app/a.py": "from app import b, c\n", "app/c.py": "" };
    const result = importCycles({ "app/c.py": "from app import b\n" }, before);
    assert.match(result.stderr, /app\/c\.py -> app\/b\.py -> app\/a\.py -> app\/c\.py/);
  });

  test("knows a renamed file's old circle", () => {
    const body = Array.from({ length: 20 }, (_, i) => `X${i} = ${i}\n`).join("");
    const repo = repoWithChange(
      { "app/a.py": "from app import new\n" },
      { ...PROJECT, ...CIRCLE, "app/b.py": `from app import a\n${body}` },
    );
    git(repo, "mv", "app/b.py", "app/new.py");
    git(repo, "commit", "-qm", "rename");

    const result = run(repo);
    assert.equal(result.status, 0, result.stderr);
  });

  test("finds one in an app in a subfolder", () => {
    const files = Object.fromEntries(
      Object.entries(CIRCLE).map(([path, text]) => [`backend/${path}`, text]),
    );
    const repo = repoWithChange(files, { "backend/ruff.toml": "" });
    assert.match(run(repo).stderr, /backend\/app\/a\.py -> backend\/app\/b\.py/);
  });
});

describe("import-cycles: what it leaves behind, and when it can't check", options, () => {
  test("leaves the repository as it was, with what is staged still staged", () => {
    const repo = repoWithChange(CIRCLE, PROJECT);
    write(repo, { "app/a.py": "from app import b\n\nSTAGED = b\n", "app/new.py": "" });
    git(repo, "add", "app/a.py");
    const before = git(repo, "status", "--porcelain");

    assert.match(run(repo).stderr, /new circular import/);
    assert.equal(git(repo, "status", "--porcelain"), before);
    assert.equal(git(repo, "worktree", "list").trim().split("\n").length, 1);
  });

  test("writes nothing through a link in the repository to a file outside it", () => {
    const outside = join(tempDir(), "outside.py");
    const source = "if t.TYPE_CHECKING:\n    import app\n";
    writeFileSync(outside, source);
    const repo = repoWithChange(CIRCLE, PROJECT);
    // Straight into git: on Windows, making a link on disk takes special rights.
    write(repo, { target: outside });
    const target = git(repo, "hash-object", "-w", "target").trim();
    git(repo, "update-index", "--add", "--cacheinfo", `120000,${target},app/link.py`);
    git(repo, "commit", "-qm", "link");

    assert.match(run(repo).stderr, /new circular import/);
    assert.equal(readFileSync(outside, "utf8"), source);
  });

  test("skips a Python file where the project doesn't use Ruff", () => {
    const result = run(repoWithChange(CIRCLE));
    assert.equal(result.status, 0, result.stderr);
  });

  test("reads the old code with today's Ruff settings, so only the code differs", () => {
    // Settings another version of Ruff needs would stop the installed one.
    const before = { ...CIRCLE, "ruff.toml": 'required-version = "==0.0.1"\n' };
    const after = { ...PROJECT, "app/a.py": "from app import b\n\nX = b\n" };
    const result = importCycles(after, before);

    assert.equal(result.status, 0, result.stderr);
  });

  test("says to update a Ruff too old to tell typing imports apart", () => {
    const error = "error: unexpected argument '--no-type-checking-imports' found";
    const old = tempDir();
    write(old, { "ruff.py": `import sys\n\nsys.exit(${JSON.stringify(error)})\n` });
    const result = run(repoWithChange(CIRCLE, PROJECT), { PYTHONPATH: old });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Ruff is too old.* Update it/);
  });

  test("fails when Ruff doesn't run, rather than passing", () => {
    const env = { VIRTUAL_ENV: join(tempDir(), "missing") };
    const result = run(repoWithChange({ "app/new.py": "" }, PROJECT), env);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /could not run Ruff/);
  });
});
