/**
 * Checks that a project's quality gate exists: a format check, a type check,
 * lint, and tests. The `gate` command refuses to run while one is missing, and
 * `setup` adds what it can.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { isJavascriptProject, isPythonProject, readIfExists } from "./standards.mjs";
import { strictProblems } from "./strict-typescript.mjs";

/** npm scripts every JavaScript or TypeScript project's gate runs. */
export const GATE_SCRIPTS = ["format:check", "lint", "test"];
export const TYPECHECK_SCRIPT = "typecheck";

const RUFF_CONFIGS = ["ruff.toml", ".ruff.toml"];
const MYPY_FILES = ["mypy.ini", ".mypy.ini"];
const CHECKS_UNTYPED = /^\s*(check_untyped_defs|strict)\s*=\s*(true|True)\b/m;
const TEST_MARKERS = ["tests", "test", "conftest.py"];

/**
 * @param {string} projectDir
 * @returns {Record<string, unknown>}
 */
export function npmScripts(projectDir) {
  try {
    const scripts = JSON.parse(readIfExists(join(projectDir, "package.json"))).scripts;
    return scripts && typeof scripts === "object" ? scripts : {};
  } catch {
    return {};
  }
}

/** @param {string} projectDir */
function javascriptProblems(projectDir) {
  const scripts = npmScripts(projectDir);
  const typescript = existsSync(join(projectDir, "tsconfig.json"));
  const missing = [...GATE_SCRIPTS, ...(typescript ? [TYPECHECK_SCRIPT] : [])]
    .filter((name) => typeof scripts[name] !== "string")
    .map((name) => `quality gate: package.json has no "${name}" script`);
  return typescript ? [...missing, ...strictProblems(projectDir)] : missing;
}

/**
 * The text of one TOML or INI section, up to the next section header.
 *
 * @param {string} text
 * @param {string} header Such as "[tool.mypy]".
 */
function section(text, header) {
  const start = text.indexOf(header);
  if (start === -1) return null;
  const rest = text.slice(start + header.length);
  const next = rest.search(/^\[/m);
  return next === -1 ? rest : rest.slice(0, next);
}

/**
 * True when the project's type checker is pyright rather than mypy.
 *
 * @param {string} projectDir
 */
export function usesPyright(projectDir) {
  return (
    existsSync(join(projectDir, "pyrightconfig.json")) ||
    readIfExists(join(projectDir, "pyproject.toml")).includes("[tool.pyright]")
  );
}

/**
 * The project's mypy config sections, from every file mypy reads.
 *
 * @param {string} projectDir
 */
function mypySections(projectDir) {
  return [
    ...MYPY_FILES.map((name) => section(readIfExists(join(projectDir, name)), "[mypy]")),
    section(readIfExists(join(projectDir, "setup.cfg")), "[mypy]"),
    section(readIfExists(join(projectDir, "pyproject.toml")), "[tool.mypy]"),
  ].filter((text) => text !== null);
}

/** @param {string} projectDir */
export const hasTypeCheckerConfig = (projectDir) =>
  usesPyright(projectDir) || mypySections(projectDir).length > 0;

/**
 * Pyright checks unannotated code by default. Mypy skips the bodies of
 * functions without type hints unless told otherwise, so it needs
 * `check_untyped_defs` (or `strict`) to check the code agents tend to write.
 *
 * @param {string} projectDir
 */
function typeCheckerProblem(projectDir) {
  if (usesPyright(projectDir)) return null;
  const mypy = mypySections(projectDir);
  if (!mypy.length) return "quality gate: no type checker config (mypy or pyright)";
  return mypy.some((text) => CHECKS_UNTYPED.test(text))
    ? null
    : "quality gate: mypy skips functions without type hints; set check_untyped_defs = true";
}

/** @param {string} projectDir */
export const hasPytestConfig = (projectDir) =>
  existsSync(join(projectDir, "pytest.ini")) ||
  readIfExists(join(projectDir, "pyproject.toml")).includes("[tool.pytest") ||
  readIfExists(join(projectDir, "setup.cfg")).includes("[tool:pytest]");

/** @param {string} projectDir */
export const hasRuffConfig = (projectDir) =>
  RUFF_CONFIGS.some((name) => existsSync(join(projectDir, name))) ||
  readIfExists(join(projectDir, "pyproject.toml")).includes("[tool.ruff");

/** @param {string} projectDir */
function pythonProblems(projectDir) {
  const hasTests =
    TEST_MARKERS.some((name) => existsSync(join(projectDir, name))) || hasPytestConfig(projectDir);
  return [
    hasRuffConfig(projectDir) ? null : "quality gate: no Ruff config (lint and format check)",
    typeCheckerProblem(projectDir),
    hasTests ? null : "quality gate: no tests (a tests/ folder or a pytest config)",
  ].filter((problem) => problem !== null);
}

/**
 * What the project's gate is missing; empty when every check is in place.
 *
 * @param {string} projectDir
 * @returns {string[]}
 */
export function gateProblems(projectDir) {
  return [
    ...(isJavascriptProject(projectDir) ? javascriptProblems(projectDir) : []),
    ...(isPythonProject(projectDir) ? pythonProblems(projectDir) : []),
  ];
}
