/**
 * Fails when a change is big and none of its commit messages has the
 * architecture note: in four lines, how the change fits, why it is this way,
 * what could go wrong and how it was proven.
 */
import { spawnSync } from "node:child_process";
import { baseCommand } from "./base-command.mjs";
import { measure } from "./change-size.mjs";

/** The most lines a change can have without a note. */
export const NOTE_OVER = 400;
/** The note's parts, with what each one tells. */
const PARTS = [
  ["How it fits", "which major parts talk to each other"],
  ["Why this way", "the key decision, and what to edit to swap it out"],
  ["What could go wrong", "the main risk"],
  ["How we know it works", "the check, test or real run that proves it"],
];
const LABELS = PARTS.map(([label]) => label);
/** What can follow a label left empty: the next label, or a trailer such as Co-Authored-By. */
const NEXT = `${LABELS.join("|")}|\\w+(?:-\\w+)+:`;

export const USAGE = `Usage: dovindustries-standards change-note --base <ref>

  Fails if the change from <ref> to HEAD is more than ${NOTE_OVER} lines, counted as
  change-size does, and no commit message in it has an architecture note:
  ${LABELS.slice(0, 3).join(", ")} and ${LABELS[3]}.
`;

/** Without Markdown's marks, "- **How it fits:**" reads "How it fits:". @param {string} text */
const plain = (text) => text.replace(/[*_#>`]/g, "").replace(/^[ \t]*(?:[-•][ \t]+)?/gm, "");

/**
 * True when a message has `label` at the start of a line, and says something
 * after it, on that line or below it.
 *
 * @param {string} message
 * @param {string} label
 */
const hasPart = (message, label) =>
  new RegExp(`^${label}[ \\t]*(?::|\\r?\\n)\\s*(?!${NEXT})\\S`, "im").test(plain(message));

/** @param {string} base */
function commitMessages(base) {
  const log = spawnSync("git", ["log", "--format=%B%x00", `${base}..HEAD`], { encoding: "utf8" });
  return (log.stdout ?? "").split("\0");
}

/** Runs the command; returns the exit status and what to print. */
export const runChangeNote = baseCommand({
  usage: USAGE,
  run: (base) => {
    const size = measure(base);
    if (size.error !== undefined) return { status: 1, stderr: `${size.error}\n` };
    if (size.total <= NOTE_OVER) {
      return { status: 0, stdout: `${size.total} lines, which need no architecture note.\n` };
    }
    const messages = commitMessages(base);
    const missing = LABELS.filter((label) => !messages.some((message) => hasPart(message, label)));
    if (!missing.length) return { status: 0, stdout: "The architecture note is there.\n" };
    const parts = PARTS.map(([label, tells]) => `${label}: ${tells}`).join("\n");
    return {
      status: 1,
      stderr:
        `${size.total} lines, and over ${NOTE_OVER} a change needs an architecture note in a` +
        ` commit message. Missing: ${missing.join(", ")}.\n\nSay each in a line of your own:\n\n` +
        `${parts}\n\nAdd it with \`git commit --allow-empty\`, or split the change into smaller` +
        " ones. A change with nothing to explain, such as a mechanical rename, takes a" +
        " `Large-change: <reason>` line in a commit message instead.\n",
    };
  },
});
