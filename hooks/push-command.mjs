/**
 * Reads a shell command the way the Claude Code hook needs: whether it runs
 * `git push`, and in which folder, following `cd` and `git -C` on the way.
 */
import { resolve } from "node:path";
import { shellTokens, substitutions } from "./shell-words.mjs";

/** @typedef {{ word: string, literal: boolean }} Word */

/**
 * A folder the shell works out itself, such as `$DIR`, `~` or `cd -`, which
 * this can't follow.
 *
 * @param {Word} word
 */
const unknowable = ({ word, literal }) => !literal || word === "-";

/**
 * The folder `target` names from `dir`: `fallback` when it can't follow it,
 * `dir` when there is none.
 *
 * @param {Word | undefined} target
 * @param {string} dir
 * @param {string} fallback
 */
function folderFor(target, dir, fallback) {
  if (!target) return dir;
  return unknowable(target) ? fallback : resolve(dir, target.word);
}

/**
 * The folder a `git ...` command runs in, and whether it is a push.
 *
 * @param {Word[]} args The words after `git`.
 * @param {string} dir
 */
function gitCommand(args, dir) {
  const word = (/** @type {number} */ n) => args[n]?.word ?? "";
  let at = dir;
  let i = 0;
  while (word(i).startsWith("-")) {
    if (word(i) === "-C") at = folderFor(args[i + 1], at, dir);
    i += ["-C", "-c"].includes(word(i)) ? 2 : 1;
  }
  return { at, push: word(i) === "push" };
}

/**
 * The folder after one simple command: a `cd` moves it, to the start folder
 * when it can't follow where.
 *
 * @param {Word[]} command
 * @param {string} dir
 * @param {string} startDir
 */
function folderAfter([program, target], dir, startDir) {
  return ["cd", "pushd"].includes(program?.word ?? "") ? folderFor(target, dir, startDir) : dir;
}

/**
 * The command's simple commands, each as its words, with the brackets around
 * them.
 *
 * @param {string} command
 * @returns {(Word[] | "(" | ")")[]}
 */
function simpleCommands(command) {
  /** @type {(Word[] | "(" | ")")[]} */
  const parts = [];
  /** @type {Word[]} */
  let current = [];
  for (const token of shellTokens(command)) {
    if ("word" in token) {
      current.push(token);
      continue;
    }
    parts.push(current);
    current = [];
    if (token.op === "(" || token.op === ")") parts.push(token.op);
  }
  parts.push(current);
  return parts;
}

/**
 * The folder the command's first `git push` runs in, following each `cd` and
 * `git -C` before it from `startDir`; null when the command doesn't push. A
 * `cd` inside brackets runs in a subshell, so it ends at the closing bracket.
 *
 * @param {string} command
 * @param {string} startDir
 * @returns {string | null}
 */
export function pushFolder(command, startDir) {
  let dir = startDir;
  /** @type {string[]} The folders to return to at each closing bracket. */
  const outer = [];
  for (const part of simpleCommands(command)) {
    if (part === "(") outer.push(dir);
    else if (part === ")") dir = outer.pop() ?? dir;
    else {
      const pushed = pushIn(part, dir);
      if (pushed) return pushed;
      dir = folderAfter(withoutAssignments(part), dir, startDir);
    }
  }
  return null;
}

/**
 * Where one simple command pushes from: itself, when it is `git push`, or a
 * command substituted into one of its words, such as `out=$(git push)`;
 * null when it doesn't push.
 *
 * @param {Word[]} part
 * @param {string} dir
 * @returns {string | null}
 */
function pushIn(part, dir) {
  for (const { word, literal } of part) {
    if (literal) continue;
    for (const inner of substitutions(word)) {
      const pushed = pushFolder(inner, dir);
      if (pushed) return pushed;
    }
  }
  const [program, ...args] = withoutAssignments(part);
  if (program?.word !== "git") return null;
  const { at, push } = gitCommand(args, dir);
  return push ? at : null;
}

/**
 * A simple command's words after any `FOO=bar` assignments before it.
 *
 * @param {Word[]} part
 */
function withoutAssignments(part) {
  const first = part.findIndex(({ word }) => !/^\w+=/.test(word));
  return first < 0 ? [] : part.slice(first);
}

/**
 * True when one of the shell command's parts runs `git push`, with or without
 * git options before it, such as `git -C app push`.
 *
 * @param {string} command
 */
export const isPush = (command) => pushFolder(command, ".") !== null;
