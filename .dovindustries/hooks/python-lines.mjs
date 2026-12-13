/**
 * The Python file-length limit, shared by the write hook and the `file-size`
 * command. Ruff has no rule for file length.
 */

export const MAX_PYTHON_LINES = 400;

/**
 * Counts lines that are not blank and not `#` comments.
 *
 * @param {string} text
 */
export function codeLines(text) {
  return text.split("\n").filter((line) => line.trim() && !line.trim().startsWith("#")).length;
}

/**
 * Why a Python file is too long, or null.
 *
 * @param {string} text
 */
export function lengthProblem(text) {
  const lines = codeLines(text);
  return lines > MAX_PYTHON_LINES
    ? `${lines} lines of code; the limit is ${MAX_PYTHON_LINES}. Split by responsibility.`
    : null;
}
