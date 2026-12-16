/**
 * Runs one check with its output streamed live, so a long check shows it is
 * working instead of looking stuck. Every line carries the check's name and
 * the elapsed time; the whole output is also kept for the failure report.
 */
import { spawn } from "node:child_process";

/** @typedef {{ file: string, args: string[] }} Runner */
/** @typedef {{ name: string, args: string[], cwd: string }} Check */
/** @typedef {{ status: number | null, stdout: string, stderr: string, error?: unknown }} CheckResult */

/**
 * @param {string} name
 * @param {number} start
 */
const tag = (name, start) => `[gate:${name} +${((Date.now() - start) / 1000).toFixed(1)}s]`;

/**
 * Forwards `stream` to `write` line by line, each line tagged; resolves with
 * the whole text, including a final line without a newline, when it ends.
 *
 * @param {import("node:stream").Readable} stream
 * @param {(line: string) => void} write
 * @returns {Promise<string>}
 */
function forward(stream, write) {
  return new Promise((resolve) => {
    let text = "";
    let pending = "";
    stream.on("data", (chunk) => {
      text += chunk;
      const lines = (pending + chunk).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) write(line);
    });
    stream.on("end", () => {
      if (pending) write(pending);
      resolve(text);
    });
  });
}

/**
 * Runs the check, streaming its output live. Resolves with what spawnSync
 * would have returned, so callers keep their failure reports unchanged.
 *
 * @param {Runner} runner
 * @param {Check} check
 * @returns {Promise<CheckResult>}
 */
export function runCheck(runner, check) {
  process.stderr.write(`dovindustries: ${check.name}…\n`);
  const start = Date.now();
  return new Promise((resolve) => {
    const child = spawn(runner.file, [...runner.args, ...check.args], {
      cwd: check.cwd,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    /**
     * @param {number | null} status
     * @param {unknown} [error]
     */
    const done = (status, error) => {
      if (settled) return;
      settled = true;
      const seconds = ((Date.now() - start) / 1000).toFixed(1);
      const outcome = status === 0 ? "done" : "failed";
      process.stderr.write(`dovindustries: ${check.name} ${outcome} in ${seconds}s.\n`);
      resolve(error === undefined ? { status, stdout, stderr } : { status, stdout, stderr, error });
    };
    const watched = [
      forward(child.stdout, (line) => process.stderr.write(`${tag(check.name, start)} ${line}\n`)),
      forward(child.stderr, (line) => process.stderr.write(`${tag(check.name, start)} ${line}\n`)),
    ];
    watched[0].then((text) => (stdout = text));
    watched[1].then((text) => (stderr = text));
    child.on("error", (error) => done(null, error));
    child.on("close", (status) => {
      void Promise.all(watched).then(() => done(status));
    });
  });
}
