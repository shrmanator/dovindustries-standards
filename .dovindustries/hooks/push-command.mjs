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
 * The folders the command's `git push`es run in, in order, following each
 * `cd` and `git -C` before them from `startDir`; empty when it doesn't push.
 * A `cd` inside brackets runs in a subshell, so it ends at the closing bracket.
 *
 * @param {string} command
 * @param {string} startDir
 * @returns {string[]}
 */
export function pushFolders(command, startDir) {
  let dir = startDir;
  /** @type {string[]} The folders to return to at each closing bracket. */
  const outer = [];
  /** @type {string[]} */
  const pushes = [];
  for (const part of simpleCommands(command)) {
    if (part === "(") outer.push(dir);
    else if (part === ")") dir = outer.pop() ?? dir;
    else {
      pushes.push(...pushesIn(part, dir));
      dir = folderAfter(withoutAssignments(part), dir, startDir);
    }
  }
  return pushes;
}

/**
 * The folder the command's first `git push` runs in; null when it doesn't
 * push.
 *
 * @param {string} command
 * @param {string} startDir
 */
export const pushFolder = (command, startDir) => pushFolders(command, startDir)[0] ?? null;

/**
 * Where one simple command pushes from: itself, when it is `git push`, and
 * commands substituted into its words, such as `out=$(git push)`.
 *
 * @param {Word[]} part
 * @param {string} dir
 * @returns {string[]}
 */
function pushesIn(part, dir) {
  const inner = part
    .filter(({ literal }) => !literal)
    .flatMap(({ word }) => substitutions(word).flatMap((text) => pushFolders(text, dir)));
  const [program, ...args] = withoutAssignments(part);
  if (program?.word !== "git") return inner;
  const { at, push } = gitCommand(args, dir);
  return push ? [...inner, at] : inner;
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

/** Words that stop git's own pre-push hook, or point git at another repository. */
const BYPASSES_HOOK = [
  /^--no-verify$/,
  /hookspath/i,
  /^--config-env(=|$)/,
  /^--git-dir(=|$)/,
  /^--work-tree(=|$)/,
  /^GIT_(DIR|WORK_TREE|CONFIG\w*)=/,
];

/**
 * True when git's own pre-push hook may not check this command's push: a
 * word, however it is quoted, turns it off or points git elsewhere, or a
 * `git` command has a word the shell works out itself, which could be either.
 *
 * @param {string} command
 * @returns {boolean}
 */
export function skipsGitHook(command) {
  return simpleCommands(command).some((part) => {
    if (typeof part === "string") return false;
    const isGit = withoutAssignments(part)[0]?.word === "git";
    return part.some(
      ({ word, literal }) =>
        BYPASSES_HOOK.some((pattern) => pattern.test(word)) ||
        (!literal && (isGit || substitutions(word).some(skipsGitHook))),
    );
  });
}

/**
 * True when one of the shell command's parts runs `git push`, with or without
 * git options before it, such as `git -C app push`.
 *
 * @param {string} command
 */
export const isPush = (command) => pushFolders(command, ".").length > 0;
