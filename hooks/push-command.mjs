/**
 * Reads a shell command the way the Claude Code hook needs: whether it runs
 * `git push`, and in which folder, following `cd` and `git -C` on the way.
 */
import { resolve } from "node:path";

/** @param {string} word */
const unquote = (word) => word.replace(/^(["'])(.*)\1$/, "$2");

/**
 * A folder the shell works out itself, such as `$DIR`, `~` or `cd -`, which
 * this can't follow.
 *
 * @param {string} word
 */
const unknowable = (word) => /[$`~*?]/.test(word) || word === "-";

/**
 * The words of one part of the command, after any `FOO=bar` assignments.
 *
 * @param {string} part
 */
function words(part) {
  const all = part.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
  let i = 0;
  while (/^\w+=/.test(all[i] ?? "")) i += 1;
  return all.slice(i);
}

/**
 * The folder a `git ...` part runs in, and whether it is a push.
 *
 * @param {string[]} args The words after `git`.
 * @param {string} dir
 */
function gitPart(args, dir) {
  let at = dir;
  let i = 0;
  while (args[i]?.startsWith("-")) {
    const next = args[i + 1] ?? "";
    if (args[i] === "-C") at = unknowable(next) ? dir : resolve(at, unquote(next));
    i += ["-C", "-c"].includes(args[i]) ? 2 : 1;
  }
  return { at, push: args[i] === "push" };
}

/**
 * The folder after one part of the command: a `cd` moves it, to the start
 * folder when it can't follow where.
 *
 * @param {string[]} parsed The part's words.
 * @param {string} dir
 * @param {string} startDir
 */
function folderAfter([program, target], dir, startDir) {
  if (!["cd", "pushd"].includes(program ?? "") || !target) return dir;
  return unknowable(target) ? startDir : resolve(dir, unquote(target));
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
  for (const part of command.split(/([()])|[;&|\n]+/)) {
    if (part === "(") outer.push(dir);
    else if (part === ")") dir = outer.pop() ?? dir;
    if (!part || part === "(" || part === ")") continue;
    const parsed = words(part);
    dir = folderAfter(parsed, dir, startDir);
    if (parsed[0] !== "git") continue;
    const { at, push } = gitPart(parsed.slice(1), dir);
    if (push) return at;
  }
  return null;
}

/**
 * True when one of the shell command's parts runs `git push`, with or without
 * git options before it, such as `git -C app push`.
 *
 * @param {string} command
 */
export const isPush = (command) => pushFolder(command, ".") !== null;
