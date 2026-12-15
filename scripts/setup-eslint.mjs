/**
 * Adds an ESLint config that uses the shared rules, to a project that has
 * none.
 *
 * It asks first, and asks only a person at a terminal: programs and CI are
 * never asked, so nothing is created on anyone's behalf. If the plugins fail
 * to install or ESLint cannot load the new config, it puts back every file it
 * changed, byte for byte, and says why.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { errorLine, lastLines, runQuietly } from "./run-quietly.mjs";
import { withSpinner } from "./spinner.mjs";

export const ESLINT_CONFIG = "eslint.config.mjs";
export const RULE_SET = "@dovindustries/standards/eslint/recommended";
export const ESLINT_PLUGINS = [
  "typescript-eslint",
  "eslint-plugin-import-x",
  "eslint-import-resolver-typescript",
];
const CONFIG_TEXT = `import { defineConfig } from "eslint/config";
import standards from "${RULE_SET}";

export default defineConfig([{ extends: [standards] }]);
`;
const ESLINT_BIN = "node_modules/eslint/bin/eslint.js";
/** The files an install changes, kept so they can be put back. */
export const INSTALL_FILES = ["package.json", "pnpm-lock.yaml", "yarn.lock", "package-lock.json"];
export const HOW_TO = 'see "Turn on lint" in docs/setup.md of the dovindustries-standards repo';

/**
 * Whether the person at the terminal wants the config. Only a typed "y" or
 * "yes" counts; programs, CI and an empty answer get no.
 *
 * @param {{ input?: NodeJS.ReadableStream & { isTTY?: boolean },
 *   output?: NodeJS.WritableStream & { isTTY?: boolean }, env?: NodeJS.ProcessEnv }} [io]
 */
export async function askToCreate(io = {}) {
  const { input = process.stdin, output = process.stdout, env = process.env } = io;
  if (!input.isTTY || !output.isTTY || env.CI) return false;
  const prompt = createInterface({ input, output });
  try {
    const answer = await prompt.question(`\nCreate ${ESLINT_CONFIG} with the shared rules? (y/N) `);
    return /^y(es)?$/i.test(answer.trim());
  } finally {
    prompt.close();
  }
}

/**
 * The install files as they are now; null for one that does not exist.
 *
 * @param {string} projectDir
 */
function keep(projectDir) {
  return INSTALL_FILES.map((path) => {
    const full = join(projectDir, path);
    return /** @type {const} */ ([full, existsSync(full) ? readFileSync(full) : null]);
  });
}

/** @param {ReturnType<typeof keep>} kept */
function putBack(kept) {
  for (const [path, bytes] of kept) {
    if (bytes === null) rmSync(path, { force: true });
    else writeFileSync(path, bytes);
  }
}

/**
 * Installs the plugins, writes the config and has ESLint load it; returns why
 * that failed, or null.
 *
 * @param {string} projectDir
 * @param {string[]} addDev Such as ["pnpm", "add", "-D"].
 */
async function addConfig(projectDir, addDev) {
  const install = await runQuietly([...addDev, ...ESLINT_PLUGINS], projectDir);
  if (install.status !== 0) return `its plugins did not install: ${lastLines(install.output)}`;
  writeFileSync(join(projectDir, ESLINT_CONFIG), CONFIG_TEXT);
  // Resolving the config for a TypeScript file loads every plugin and parser in it.
  const check = await runQuietly(
    [process.execPath, ESLINT_BIN, "--print-config", "index.ts"],
    projectDir,
  );
  return check.status === 0 ? null : `ESLint could not load it: ${errorLine(check.output)}`;
}

/**
 * @param {string} projectDir
 * @param {string[]} addDev
 * @returns {Promise<{ done?: string, todo?: string }>}
 */
export async function createConfig(projectDir, addDev) {
  const kept = keep(projectDir);
  const problem = await withSpinner(`Adding ${ESLINT_CONFIG}`, () => addConfig(projectDir, addDev));
  if (!problem) return { done: `${ESLINT_CONFIG}: created with the shared rules` };
  rmSync(join(projectDir, ESLINT_CONFIG), { force: true });
  putBack(kept);
  return {
    todo: `Add an ESLint config with the shared rules. Setup tried and put every file back, because ${problem}. To add it by hand, ${HOW_TO}.`,
  };
}
