import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { parseNumstat } from "../scripts/change-size.mjs";
import { runScript, tempDir } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";
const lines = (count) => `${Array.from({ length: count }, (_, i) => `line ${i}`).join("\n")}\n`;

function git(repo, ...args) {
  const result = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd: repo,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
}

function write(repo, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
}

/**
 * A repo with a "base" branch holding `before`, and HEAD adding `after`.
 *
 * @param {Record<string, string | Buffer>} after
 * @param {Record<string, string | Buffer>} [before]
 */
function repoWithChange(after, before = { "README.md": "hi\n" }) {
  const repo = tempDir();
  git(repo, "init", "-q", "-b", "base");
  write(repo, before);
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "base");
  git(repo, "checkout", "-qb", "change");
  write(repo, after);
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "change");
  return repo;
}

const changeSize = (repo, ...args) => runScript(CLI, ["change-size", ...args], { cwd: repo });

describe("change-size", () => {
  test("passes at the limit and fails one line over, naming the largest files", () => {
    const repo = repoWithChange({ "src/a.ts": lines(6), "src/b.ts": lines(4) });

    assert.equal(changeSize(repo, "--base", "base", "--max", "10").status, 0);
    const over = changeSize(repo, "--base", "base", "--max", "9");
    assert.equal(over.status, 1);
    assert.match(over.stderr, /10 lines changed \(limit 9\)/);
    assert.match(over.stderr, /6 {2}src\/a\.ts\n\s+4 {2}src\/b\.ts/);
    assert.match(over.stderr, /Split it into smaller changes/);
  });

  test("counts removed lines as well as added ones", () => {
    const repo = repoWithChange({ "a.ts": lines(2) }, { "a.ts": lines(5) });

    assert.match(changeSize(repo, "--base", "base").stdout, /^3 lines changed/);
  });

  test("leaves out lockfiles, generated files and the standards' copies", () => {
    const repo = repoWithChange({
      "package-lock.json": lines(500),
      "app/pnpm-lock.yaml": lines(500),
      ".gitattributes": "gen/** linguist-generated\n",
      "gen/types.ts": lines(500),
      ".claude/rules/dovindustries-coding-rules.md": lines(500),
      "src/app.ts": lines(3),
    });

    assert.match(changeSize(repo, "--base", "base").stdout, /^4 lines changed/);
  });

  test("counts a renamed file by its edited lines, and a binary file as none", () => {
    const repo = repoWithChange({ "empty.ts": "" }, { "old.ts": lines(2000) });
    renameSync(join(repo, "old.ts"), join(repo, "new.ts"));
    write(repo, { "logo.png": Buffer.from([0, 1, 2, 0, 255]) });
    git(repo, "add", "-A");
    git(repo, "commit", "-qm", "rename");

    assert.match(changeSize(repo, "--base", "base").stdout, /^0 lines changed/);
  });

  test("rejects missing or bad options without measuring", () => {
    const repo = repoWithChange({ "a.ts": lines(1) });

    assert.match(changeSize(repo).stderr, /--base is required/);
    assert.match(changeSize(repo, "--base").stderr, /--base needs a value/);
    assert.match(changeSize(repo, "--base", "base", "--max", "0").stderr, /whole number/);
    assert.match(changeSize(repo, "--base", "base", "--max", "1.5").stderr, /whole number/);
    assert.match(changeSize(repo, "--bse", "base").stderr, /unknown option --bse/);
    for (const args of [[], ["--bse", "x"]]) assert.equal(changeSize(repo, ...args).status, 1);
  });

  test("reports a base git does not know instead of passing", () => {
    const result = changeSize(repoWithChange({ "a.ts": lines(1) }), "--base", "nope");

    assert.equal(result.status, 1);
    assert.match(result.stderr, /nope/);
  });

  test("--help prints usage", () => {
    const result = changeSize(tempDir(), "--help");

    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage: dovindustries-standards change-size/);
  });

  test("parses renames in git's NUL-separated numstat", () => {
    const output = "3\t1\ta.ts\0" + "2\t0\t\0old.ts\0new.ts\0" + "-\t-\tlogo.png\0";

    assert.deepEqual(parseNumstat(output), [
      { path: "a.ts", lines: 4 },
      { path: "new.ts", lines: 2 },
      { path: "logo.png", lines: 0 },
    ]);
  });
});
