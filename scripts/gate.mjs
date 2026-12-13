/**
 * Checks that a project's quality gate exists: a format check, a type check,
 * lint, and tests. The standards can't run a project's checks for it, but they
 * can refuse to call a project current while one is missing.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isPythonProject } from "./standards.mjs";

/** npm scripts every JavaScript or TypeScript project's gate runs. */
export const GATE_SCRIPTS = ["format:check", "lint", "test"];
export const TYPECHECK_SCRIPT = "typecheck";

const RUFF_CONFIGS = ["ruff.toml", ".ruff.toml"];
const TYPE_CHECKER_CONFIGS = ["mypy.ini", ".mypy.ini", "pyrightconfig.json"];
const TYPE_CHECKER_SECTIONS = /^\[tool\.(mypy|pyright)\]/m;

/** @param {string} path */
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");

/**
 * @param {string} projectDir
 * @returns {Record<string, unknown>}
 */
function npmScripts(projectDir) {
  try {
    const scripts = JSON.parse(read(join(projectDir, "package.json"))).scripts;
    return scripts && typeof scripts === "object" ? scripts : {};
  } catch {
    return {};
  }
}

/** @param {string} projectDir */
function javascriptProblems(projectDir) {
  const scripts = npmScripts(projectDir);
  const required = existsSync(join(projectDir, "tsconfig.json"))
    ? [...GATE_SCRIPTS, TYPECHECK_SCRIPT]
    : GATE_SCRIPTS;
  return required
    .filter((name) => typeof scripts[name] !== "string")
    .map((name) => `quality gate: package.json has no "${name}" script`);
}

/** @param {string} projectDir */
function pythonProblems(projectDir) {
  const pyproject = read(join(projectDir, "pyproject.toml"));
  const problems = [];
  const hasRuff =
    RUFF_CONFIGS.some((name) => existsSync(join(projectDir, name))) ||
    /^\[tool\.ruff/m.test(pyproject);
  if (!hasRuff) problems.push("quality gate: no Ruff config (lint and format check)");
  const hasTypeChecker =
    TYPE_CHECKER_CONFIGS.some((name) => existsSync(join(projectDir, name))) ||
    TYPE_CHECKER_SECTIONS.test(pyproject);
  if (!hasTypeChecker) problems.push("quality gate: no type checker config (mypy or pyright)");
  return problems;
}

/**
 * What the project's gate is missing; empty when every check is in place.
 *
 * @param {string} projectDir
 * @returns {string[]}
 */
export function gateProblems(projectDir) {
  return [
    ...(existsSync(join(projectDir, "package.json")) ? javascriptProblems(projectDir) : []),
    ...(isPythonProject(projectDir) ? pythonProblems(projectDir) : []),
  ];
}
