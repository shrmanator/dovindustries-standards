/**
 * Splits a shell command into words and operators the way the shell does for
 * quoting: a `;`, `(` or space inside quotes is part of a word, not syntax.
 * It does not run or expand anything; a word the shell would expand, such as
 * `$DIR`, `~` or `$(pwd)`, is marked as not literal instead.
 */

/** @typedef {{ word: string, literal: boolean } | { op: string }} Token */

const OPERATORS = new Set([";", "&", "|", "(", ")", "\n"]);

/** A backslash before a line break joins the two lines into one. */
// Only before a line feed: before a carriage return, the backslash escapes it,
// and the line feed after still ends the command.
const CONTINUATION = /^\\\n/;

/** @param {string} text @param {number} i The length of a continuation at `i`, or 0. */
const continuation = (text, i) => CONTINUATION.exec(text.slice(i, i + 2))?.[0].length ?? 0;

/**
 * Where the `$(...)` that opens at `start` ends: the index after its closing
 * bracket, skipping quoted text and nested brackets.
 *
 * @param {string} text
 * @param {number} start The index of the `$`.
 */
function substitutionEnd(text, start) {
  let depth = 0;
  let i = start + 1;
  for (; i < text.length; i += 1) {
    const char = text[i];
    if (char === "'" || char === '"') {
      const close = text.indexOf(char, i + 1);
      i = close < 0 ? text.length : close;
    } else if (char === "(") depth += 1;
    else if (char === ")" && --depth === 0) return i + 1;
  }
  return text.length;
}

/**
 * Reads one double-quoted string from just after its opening quote; returns
 * its text, where it ends, and whether it expands anything.
 *
 * @param {string} text
 * @param {number} start
 */
function doubleQuoted(text, start) {
  let value = "";
  let expands = false;
  let i = start;
  while (i < text.length && text[i] !== '"') {
    if (text[i] === "\\" && i + 1 < text.length) {
      const joined = continuation(text, i);
      value += joined ? "" : text[i + 1];
      i += joined || 2;
      continue;
    }
    if (text[i] === "$" || text[i] === "`") expands = true;
    const end = text.startsWith("$(", i) ? substitutionEnd(text, i) : i + 1;
    value += text.slice(i, end);
    i = end;
  }
  return { value, end: i + 1, expands };
}

/** @typedef {{ value: string, end: number, expands: boolean }} Piece */

/**
 * A single-quoted string from `i`, or an ANSI-C one (`$'...'`), whose escapes
 * make it something this can't follow.
 *
 * @param {string} text
 * @param {number} i
 * @returns {Piece}
 */
function singleQuoted(text, i) {
  const ansi = text[i] === "$";
  const open = i + (ansi ? 2 : 1);
  let close = open;
  // In ANSI-C quoting, \' is a quote inside the string, not its end.
  while (close < text.length && text[close] !== "'") close += ansi && text[close] === "\\" ? 2 : 1;
  close = Math.min(close, text.length);
  return { value: text.slice(open, close), end: close + 1, expands: ansi };
}

/**
 * An escaped character from `i`; a line continuation joins the lines.
 *
 * @param {string} text
 * @param {number} i
 * @returns {Piece}
 */
function escaped(text, i) {
  const joined = continuation(text, i);
  return { value: joined ? "" : (text[i + 1] ?? ""), end: i + (joined || 2), expands: false };
}

/**
 * A command substitution from `i`, `$(...)` or in backquotes.
 *
 * @param {string} text
 * @param {number} i
 * @returns {Piece}
 */
function substitution(text, i) {
  if (text[i] === "$") {
    const end = substitutionEnd(text, i);
    return { value: text.slice(i, end), end, expands: true };
  }
  const end = text.indexOf("`", i + 1);
  const close = end < 0 ? text.length : end + 1;
  return { value: text.slice(i, close), end: close, expands: true };
}

/**
 * Reads the quoted, substituted or escaped piece of a word that starts at
 * `i`; null when the character there is plain.
 *
 * @param {string} text
 * @param {number} i
 * @returns {Piece | null}
 */
function quotedPiece(text, i) {
  const char = text[i];
  if (char === "\\") return escaped(text, i);
  if (char === '"') return doubleQuoted(text, i + 1);
  if (char === "'" || text.startsWith("$'", i)) return singleQuoted(text, i);
  if (char === "`" || text.startsWith("$(", i)) return substitution(text, i);
  return null;
}

/** @param {string} char True for a space or operator, which ends a word. */
const endsWord = (char) => /\s/.test(char) || OPERATORS.has(char);

/**
 * True when an unquoted character expands: a variable, a file pattern, or
 * the home folder at a word's start.
 *
 * @param {string} char
 * @param {boolean} atStart
 */
const expands = (char, atStart) => /[$*?]/.test(char) || (char === "~" && atStart);

/**
 * Reads one word from `start`, up to an unquoted space or operator.
 *
 * @param {string} text
 * @param {number} start
 */
function readWord(text, start) {
  let word = "";
  let literal = true;
  let i = start;
  while (i < text.length && !endsWord(text[i] ?? "")) {
    const piece = quotedPiece(text, i);
    if (piece) {
      word += piece.value;
      literal &&= !piece.expands;
      i = piece.end;
      continue;
    }
    literal &&= !expands(text[i] ?? "", i === start);
    word += text[i];
    i += 1;
  }
  return { token: { word, literal }, end: i };
}

/**
 * The commands that a word's `$(...)` and backquoted substitutions run.
 *
 * @param {string} word
 * @returns {string[]}
 */
export function substitutions(word) {
  /** @type {string[]} */
  const inner = [];
  let i = 0;
  while (i < word.length) {
    if (word.startsWith("$(", i)) {
      const end = substitutionEnd(word, i);
      inner.push(word.slice(i + 2, end - 1));
      i = end;
    } else if (word[i] === "`") {
      const end = word.indexOf("`", i + 1);
      inner.push(word.slice(i + 1, end < 0 ? word.length : end));
      i = end < 0 ? word.length : end + 1;
    } else i += 1;
  }
  return inner;
}

/**
 * The command's words and operators, in order.
 *
 * @param {string} text
 * @returns {Token[]}
 */
export function shellTokens(text) {
  /** @type {Token[]} */
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const char = text[i] ?? "";
    if (OPERATORS.has(char)) {
      tokens.push({ op: char });
      i += 1;
    } else if (continuation(text, i)) {
      i += continuation(text, i);
    } else if (/\s/.test(char)) {
      i += 1;
    } else if (char === "#") {
      // A comment runs to the end of the line.
      const end = text.indexOf("\n", i);
      i = end < 0 ? text.length : end;
    } else {
      const { token, end } = readWord(text, i);
      tokens.push(token);
      i = end;
    }
  }
  return tokens;
}
