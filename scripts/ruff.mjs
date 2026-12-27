/**
 * Runs the project's Ruff for the commands that check a change's Python files,
 * with the same Python the gate uses, so a push uses one Ruff throughout.
 */
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { foldersUp, hasRuffConfig } from "../hooks/nearest-config.mjs";
import { python } from "./run-gate.mjs";

/**
 * True for a file where the project uses Ruff. A stray script in a project
 * that doesn't is left alone, as its machine may have no Ruff to run.
 *
 * @param {string} path
 */
export const usesRuff = (path) =>
  foldersUp(resolve(path), process.cwd()).some((dir) => hasRuffConfig(dir));

/**
 * @param {string[]} args
 * @param {string} [cwd]
 * @returns {{ passed: boolean, output: string, failure: string }} `failure`
 *   says why Ruff didn't run, for when it printed nothing useful.
 */
export function runRuff(args, cwd = process.cwd()) {
  const ruff = spawnSync(python(), ["-m", "ruff", ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return {
    passed: ruff.status === 0,
    output: ruff.stdout?.trim() ?? "",
    failure: `could not run Ruff: ${ruff.error?.message ?? ruff.stderr.trim()}`,
  };
}
