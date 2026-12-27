/**
 * Checks that a project's TypeScript is strict. The type check passes whatever
 * the settings let through, so with strict off it says little.
 *
 * The project's own TypeScript reads its settings, so what a config inherits
 * counts, however the config is written.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { toPosix } from "./standards.mjs";

/** The parts of `strict` that catch the most, which a config can turn back off. */
const PARTS = ["noImplicitAny", "strictNullChecks"];
/** The error TypeScript gives an untyped parameter when it is strict. */
const UNTYPED_PARAMETER = /\bTS7006\b/;

/**
 * @typedef {{ compilerOptions: Record<string, unknown>, files?: string[],
 *   references?: Array<{ path: string }> }} Config
 */

/**
 * The project's own TypeScript compiler, from the nearest node_modules at or
 * above its folder, or null when it isn't installed there.
 *
 * @param {string} projectDir
 * @returns {string | null}
 */
function findCompiler(projectDir) {
  const installed = (/** @type {string} */ dir) =>
    join(dir, "node_modules/typescript/package.json");
  let dir = projectDir;
  while (!existsSync(installed(dir)) && dir !== dirname(dir)) dir = dirname(dir);
  if (!existsSync(installed(dir))) return null;
  const { bin } = JSON.parse(readFileSync(installed(dir), "utf8"));
  return join(dirname(installed(dir)), bin.tsc);
}

/**
 * @param {string} compiler
 * @param {string[]} args
 * @param {string} cwd
 */
const run = (compiler, args, cwd) =>
  spawnSync(process.execPath, [compiler, ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024, // It lists every file of the project too.
  });

/**
 * A config's settings with everything it inherits, or null when TypeScript
 * can't read it, which the type check reports better.
 *
 * @param {string} compiler
 * @param {string} path
 * @returns {Config | null}
 */
function readConfig(compiler, path) {
  const shown = run(compiler, ["--showConfig", "-p", path], dirname(path));
  try {
    return { compilerOptions: {}, ...JSON.parse(shown.stdout) };
  } catch {
    return null;
  }
}

/**
 * True when this TypeScript is strict without being told to be, which depends
 * on its version: it is given an untyped parameter to refuse.
 *
 * @param {string} compiler
 */
function strictByDefault(compiler) {
  const dir = mkdtempSync(join(tmpdir(), "dovindustries-"));
  try {
    writeFileSync(join(dir, "probe.ts"), "export const probe = (value) => value;\n");
    return UNTYPED_PARAMETER.test(run(compiler, ["--noEmit", "probe.ts"], dir).stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * True when the config says, on the line that turns `setting` off, why.
 *
 * @param {string} text
 * @param {string} setting
 */
const hasReason = (text, setting) =>
  new RegExp(`"${setting}"\\s*:\\s*false\\s*,?[ \\t]*//[ \\t]*\\S`).test(text);

/**
 * What stops one config from being strict, or null.
 *
 * @param {string} compiler
 * @param {string} path
 * @param {Record<string, unknown>} options
 * @returns {string | null}
 */
function problemWith(compiler, path, options) {
  const text = readFileSync(path, "utf8");
  const off = ["strict", ...PARTS].filter((setting) => options[setting] === false);
  // With all of it off, each part is off too: one reason covers them.
  const needReason = off[0] === "strict" ? ["strict"] : off;
  const unexplained = needReason.find((setting) => !hasReason(text, setting));
  if (unexplained) {
    return `turns "${unexplained}" off. Turn it on, or write why on the same line: "${unexplained}": false, // the reason`;
  }
  const decided = "strict" in options || PARTS.every((part) => part in options);
  return decided || strictByDefault(compiler)
    ? null
    : 'never turns "strict" on. Set "strict": true';
}

/**
 * The config file a reference names, which may be a folder.
 *
 * @param {string} from The config with the reference.
 * @param {string} path
 */
function referencedConfig(from, path) {
  const target = resolve(dirname(from), path);
  return existsSync(target) && statSync(target).isDirectory()
    ? join(target, "tsconfig.json")
    : target;
}

/**
 * What stops the project's TypeScript from being strict: in its tsconfig.json,
 * and in the configs that one hands over to with `references`.
 *
 * @param {string} projectDir
 * @returns {string[]}
 */
export function strictProblems(projectDir) {
  const compiler = findCompiler(resolve(projectDir));
  if (!compiler) return [];
  const problems = [];
  // Grows as the loop finds references; a Set visits each config once.
  const configs = new Set([resolve(projectDir, "tsconfig.json")]);
  for (const path of configs) {
    const config = readConfig(compiler, path);
    if (!config) continue;
    const references = config.references ?? [];
    for (const reference of references) configs.add(referencedConfig(path, reference.path));
    // One that only hands over has no files, so its own settings check nothing.
    if (references.length && !config.files?.length) continue;
    const problem = problemWith(compiler, path, config.compilerOptions);
    if (problem) {
      problems.push(`quality gate: ${toPosix(relative(resolve(projectDir), path))} ${problem}`);
    }
  }
  return problems;
}
