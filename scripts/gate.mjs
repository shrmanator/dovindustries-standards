/**
 * Checks that a project's quality gate exists: a format check, a type check,
 * lint, and tests. `--check` refuses to call a project current while one is
 * missing; the `gate` command runs them.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isPythonProject } from "./standards.mjs";

/** npm scripts every JavaScript or TypeScript project's gate runs. */
export const GATE_SCRIPTS = ["format:check", "lint", "test"];
export const TYPECHECK_SCRIPT = "typecheck";

const RUFF_CONFIGS = ["ruff.toml", ".ruff.toml"];
const MYPY_FILES = ["mypy.ini", ".mypy.ini"];
const CHECKS_UNTYPED = /^\s*(check_untyped_defs|strict)\s*=\s*(true|True)\b/m;
const TEST_MARKERS = ["tests", "test", "pytest.ini", "conftest.py"];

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
    read(join(projectDir, "pyproject.toml")).includes("[tool.pyright]")
  );
}

/**
 * Pyright checks unannotated code by default. Mypy skips the bodies of
 * functions without type hints unless told otherwise, so it needs
 * `check_untyped_defs` (or `strict`) to check the code agents tend to write.
 *
 * @param {string} projectDir
 * @param {string} pyproject
 */
function typeCheckerProblem(projectDir, pyproject) {
  if (usesPyright(projectDir)) return null;
  const mypy = [
    ...MYPY_FILES.map((name) => section(read(join(projectDir, name)), "[mypy]")),
    section(read(join(projectDir, "setup.cfg")), "[mypy]"),
    section(pyproject, "[tool.mypy]"),
  ].filter((text) => text !== null);
  if (!mypy.length) return "quality gate: no type checker config (mypy or pyright)";
  return mypy.some((text) => CHECKS_UNTYPED.test(text))
    ? null
    : "quality gate: mypy skips functions without type hints; set check_untyped_defs = true";
}

/**
 * @param {string} projectDir
 * @param {string} pyproject
 */
function testsProblem(projectDir, pyproject) {
  const hasTests =
    TEST_MARKERS.some((name) => existsSync(join(projectDir, name))) ||
    pyproject.includes("[tool.pytest") ||
    read(join(projectDir, "setup.cfg")).includes("[tool:pytest]");
  return hasTests ? null : "quality gate: no tests (a tests/ folder or a pytest config)";
}

/** @param {string} projectDir */
function pythonProblems(projectDir) {
  const pyproject = read(join(projectDir, "pyproject.toml"));
  const hasRuff =
    RUFF_CONFIGS.some((name) => existsSync(join(projectDir, name))) ||
    pyproject.includes("[tool.ruff");
  return [
    hasRuff ? null : "quality gate: no Ruff config (lint and format check)",
    typeCheckerProblem(projectDir, pyproject),
    testsProblem(projectDir, pyproject),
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
    ...(existsSync(join(projectDir, "package.json")) ? javascriptProblems(projectDir) : []),
    ...(isPythonProject(projectDir) ? pythonProblems(projectDir) : []),
  ];
}
