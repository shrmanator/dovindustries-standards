import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { codeLines, MAX_PYTHON_LINES } from "../hooks/python-lines.mjs";
import { git, repoWithChange, runScript } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";
const python = (count) => `${Array.from({ length: count }, (_, i) => `x${i} = ${i}`).join("\n")}\n`;

/** Runs `file-size --base base` inside `repo`. */
const fileSize = (repo) => runScript(CLI, ["file-size", "--base", "base"], { cwd: repo });

describe("python-lines", () => {
  test("does not count blank lines or comments", () => {
    assert.equal(codeLines("a = 1\n\n# note\n   # indented note\nb = 2\n"), 2);
  });
});

describe("file-size", () => {
  test("passes when changed Python files are within the limit", () => {
    const result = fileSize(repoWithChange({ "app/ok.py": python(MAX_PYTHON_LINES) }));
    assert.equal(result.status, 0, result.stderr);
  });

  test("fails on a changed Python file over the limit and names it", () => {
    const result = fileSize(repoWithChange({ "app/long.py": python(MAX_PYTHON_LINES + 1) }));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /app\/long\.py: 401 lines of code; the limit is 400/);
  });

  test("ignores an existing long file the change does not touch", () => {
    const repo = repoWithChange(
      { "app/new.py": python(3) },
      { "app/old.py": python(MAX_PYTHON_LINES + 50) },
    );
    assert.equal(fileSize(repo).status, 0);
  });

  test("ignores files that are not Python", () => {
    const result = fileSize(repoWithChange({ "notes.txt": python(MAX_PYTHON_LINES + 1) }));
    assert.equal(result.status, 0, result.stderr);
  });

  test("ignores a Python file the change deletes", () => {
    const repo = repoWithChange(
      { "a.py": "x = 1\n" },
      { "app/long.py": python(MAX_PYTHON_LINES + 1) },
    );
    git(repo, "rm", "-q", "app/long.py");
    git(repo, "commit", "-qm", "delete");
    const result = fileSize(repo);
    assert.equal(result.status, 0, result.stderr);
  });

  test("rejects missing or extra arguments", () => {
    for (const args of [[], ["--base"], ["--base", "--help"], ["--base", "a", "b"]]) {
      const result = runScript(CLI, ["file-size", ...args]);
      assert.equal(result.status, 1, args.join(" "));
      assert.match(result.stderr, /expected --base <ref>/);
    }
  });

  test("reports a base git does not know", () => {
    const repo = repoWithChange({ "a.py": "x = 1\n" });
    const result = runScript(CLI, ["file-size", "--base", "no-such-ref"], { cwd: repo });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no-such-ref/);
  });
});
