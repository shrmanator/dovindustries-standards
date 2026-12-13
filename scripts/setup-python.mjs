/**
 * What a Python project's gate is missing, as file changes.
 *
 * The project owns these files, so setup only adds: a pyproject.toml table or
 * a requirements line that is already there is never changed.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { hasPytestConfig, hasRuffConfig, hasTypeCheckerConfig, usesPyright } from "./gate.mjs";
import { readIfExists, withNewline } from "./standards.mjs";

const SHARED_RUFF = ".dovindustries/ruff.toml";
const RUFF_CONFIGS = ["ruff.toml", ".ruff.toml", "pyproject.toml"];
const REQUIREMENT_NAME = /^\s*([A-Za-z0-9._-]+)/;

/** @typedef {import("./setup-javascript.mjs").SetupPlan} SetupPlan */

/** @param {string} line */
const requirementName = (line) => line.match(REQUIREMENT_NAME)?.[1].toLowerCase() ?? "";

/** @param {string} projectDir */
function pyprojectTables(projectDir) {
  return [
    hasRuffConfig(projectDir) ? null : `[tool.ruff]\nextend = "${SHARED_RUFF}"\n`,
    // Without check_untyped_defs, mypy skips every function that has no type hints.
    hasTypeCheckerConfig(projectDir) ? null : "[tool.mypy]\ncheck_untyped_defs = true\n",
    hasPytestConfig(projectDir)
      ? null
      : '[tool.pytest.ini_options]\ntestpaths = ["tests"]\npythonpath = ["."]\n',
  ].filter((table) => table !== null);
}

/**
 * The gate's tools in requirements-dev.txt, which CI installs.
 *
 * @param {string} projectDir
 * @returns {import("./setup-javascript.mjs").FileChange | null}
 */
function devRequirements(projectDir) {
  const text = readIfExists(join(projectDir, "requirements-dev.txt"));
  const listed = new Set(text.split(/\r?\n/).map(requirementName));
  const tools = ["ruff", usesPyright(projectDir) ? "pyright" : "mypy", "pytest"].filter(
    (tool) => !listed.has(tool),
  );
  if (!tools.length) return null;
  // CI installs requirements-dev.txt instead of requirements.txt, so include it.
  const header =
    !text && existsSync(join(projectDir, "requirements.txt")) ? "-r requirements.txt\n" : "";
  return {
    path: "requirements-dev.txt",
    text: `${withNewline(text)}${header}${tools.join("\n")}\n`,
    summary: `added ${tools.join(", ")}`,
  };
}

/** @param {string} projectDir */
function ruffProblem(projectDir) {
  if (!hasRuffConfig(projectDir)) return null;
  const extendsShared = RUFF_CONFIGS.some((name) =>
    readIfExists(join(projectDir, name)).includes(SHARED_RUFF),
  );
  return extendsShared ? null : `Make the Ruff config extend "${SHARED_RUFF}".`;
}

/**
 * The project's pyproject.toml and requirements-dev.txt, with what setup
 * would add.
 *
 * @param {string} projectDir
 * @returns {SetupPlan}
 */
export function planPython(projectDir) {
  const tables = pyprojectTables(projectDir);
  const pyproject = readIfExists(join(projectDir, "pyproject.toml"));
  const pyprojectChange = tables.length
    ? {
        path: "pyproject.toml",
        text: [withNewline(pyproject), ...tables].filter(Boolean).join("\n"),
        summary: `added ${tables.map((table) => table.split("\n")[0]).join(", ")}`,
      }
    : null;
  const requirements = devRequirements(projectDir);
  const tools = new Set(["ruff", "mypy", "pyright", "pytest"]);
  const unpinned = (requirements?.text ?? readIfExists(join(projectDir, "requirements-dev.txt")))
    .split(/\r?\n/)
    .some((line) => tools.has(requirementName(line)) && !line.includes("=="));
  const hasTests = ["tests", "test"].some((dir) => existsSync(join(projectDir, dir)));
  return {
    changes: [pyprojectChange, requirements].filter((change) => change !== null),
    todo: [
      unpinned
        ? "Pin the tools in requirements-dev.txt (ruff==<version>), so CI and every machine agree."
        : null,
      ruffProblem(projectDir),
      hasTests ? null : "Add tests in tests/: the gate fails until there is one.",
    ].filter((item) => item !== null),
  };
}
