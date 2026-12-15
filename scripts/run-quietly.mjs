/**
 * Runs a command with its output kept, not shown, for steps such as an
 * install whose output only matters when it fails.
 */
import { spawn } from "node:child_process";
import { howToStart } from "./run-gate.mjs";

/**
 * @param {string[]} command Such as ["pnpm", "add", "-D", "prettier"].
 * @param {string} cwd
 * @returns {Promise<{ status: number | null, output: string }>}
 */
export function runQuietly(command, cwd) {
  const { file, args, shell } = howToStart(command);
  return new Promise((resolveRun) => {
    const child = spawn(file, args, { cwd, shell, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", (error) => resolveRun({ status: 1, output: error.message }));
    child.on("close", (status) => resolveRun({ status, output }));
  });
}

/**
 * The last lines of a command's output, joined into one, to say why it failed.
 *
 * @param {string} output
 */
export const lastLines = (output) => output.trim().split("\n").slice(-3).join(" ");

/**
 * The line of a Node program's output that names its error, such as
 * "Error [ERR_MODULE_NOT_FOUND]: Cannot find package ...", rather than the
 * stack trace under it; the last lines if none does.
 *
 * @param {string} output
 */
export function errorLine(output) {
  return output.split("\n").find((line) => /^\w*Error\b/.test(line)) ?? lastLines(output);
}
