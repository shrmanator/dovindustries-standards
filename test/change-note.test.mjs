import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { git, repoWithChange, runScript } from "./helpers.mjs";

const lines = (count) => "export const a = 1;\n".repeat(count);
const NOTE = `How it fits: the page calls the prices service.
Why this way: one service owns prices; to swap it, edit lib/prices.
What could go wrong: a stale price for a minute.
How we know it works: a test buys a book at the new price.`;

/** Runs change-note on a repository whose change adds `count` lines. */
function changeNote(count, ...messages) {
  const repo = repoWithChange({ "src/a.ts": lines(count) });
  for (const message of messages) git(repo, "commit", "-q", "--allow-empty", "-m", message);
  return runScript("scripts/cli.mjs", ["change-note", "--base", "base"], { cwd: repo });
}

describe("change-note", () => {
  test("asks for no note up to 400 lines, and for one above that", () => {
    assert.equal(changeNote(400).status, 0);

    const over = changeNote(401);

    assert.equal(over.status, 1);
    assert.match(over.stderr, /401 lines/);
    for (const part of ["How it fits:", "Why this way:", "What could go wrong:"]) {
      assert.ok(over.stderr.includes(part), part);
    }
    assert.match(over.stderr, /git commit --allow-empty/);
    assert.match(over.stderr, /Large-change: <reason>/);
  });

  test("accepts the note in any of the change's commit messages", () => {
    assert.equal(changeNote(401, `Add prices\n\n${NOTE}`, "Fix a typo").status, 0);
  });

  test("accepts it written in Markdown, with a label in bold or on a line of its own", () => {
    const bold = NOTE.replace(/^(.*?:)/gm, "- **$1**");
    const headings = NOTE.replace(/^(.*?): /gm, "### $1\n\n");

    assert.equal(changeNote(401, `Add prices\n\n${bold}`).status, 0);
    assert.equal(changeNote(401, `Add prices\n\n${headings}`).status, 0);
  });

  test("names the parts that are missing or empty", () => {
    const partial = `Add prices

How it fits: the page calls the prices service.
Why this way:
What could go wrong: a stale price for a minute.`;

    const { status, stderr } = changeNote(401, partial);

    assert.equal(status, 1);
    assert.match(stderr, /Missing: Why this way, How we know it works/);
  });

  test("doesn't take the words in a sentence for the note", () => {
    const sentence = "Explain how it fits: badly. I don't know why this way: nobody does.";

    assert.match(changeNote(401, sentence).stderr, /Missing: How it fits, Why this way/);
  });

  test("rejects missing options, and reports a base git does not know", () => {
    const repo = repoWithChange({ "a.ts": lines(1) });
    const run = (...args) => runScript("scripts/cli.mjs", ["change-note", ...args], { cwd: repo });

    assert.match(run().stderr, /expected --base <ref>/);
    assert.equal(run("--base", "nowhere").status, 1);
    assert.match(run("--help").stdout, /Usage: dovindustries-standards change-note/);
  });
});
