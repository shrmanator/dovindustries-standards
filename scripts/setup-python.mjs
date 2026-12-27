/**
 * What a Python project's gate is missing, as file changes.
 *
 * The project owns these files, so setup only adds: a pyproject.toml table or
 * a requirements line that is already there is never changed.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hasRuffConfig } from "../hooks/nearest-config.mjs";
import { hasPytestConfig, hasTypeCheckerConfig, usesPyright } from "./gate.mjs";
import { python } from "./run-gate.mjs";
import { STANDARDS_SOURCE } from "./setup-javascript.mjs";
import { readIfExists, withNewline } from "./standards.mjs";

const SHARED_RUFF = ".dovindustries/ruff.toml";
const RUFF_CONFIGS = ["ruff.toml", ".ruff.toml", "pyproject.toml"];
const REQUIREMENT_NAME = /^\s*([A-Za-z0-9._-]+)/;

/** @typedef {import("./setup-javascript.mjs").SetupPlan} SetupPlan */

/**
 * True when the Python the gate runs has Ruff, so its tools are installed.
 * It runs from a temporary folder: `python -m` looks in the current folder
 * first, and a project's own `ruff.py` must not run just to answer this.
 */
function toolsInstalled() {
  // A private folder: a shared temp folder could hold someone else's ruff.py.
  const empty = mkdtempSync(join(tmpdir(), "dovindustries-"));
  try {
    return spawnSync(python(), ["-m", "ruff", "--version"], { cwd: empty }).status === 0;
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
}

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
 * The gate's tools in requirements-dev.txt.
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
  // Include requirements.txt so one install covers both app and dev tools.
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
 * A Python-only project has no package.json to install the standards from, so
 * npm makes one that holds only them, and git is told to ignore the install.
 *
 * @param {string} projectDir
 * @returns {{ changes: import("./setup-javascript.mjs").FileChange[], install?: string[] }}
 */
function standardsInstall(projectDir) {
  if (existsSync(join(projectDir, "package.json"))) return { changes: [] };
  const gitignore = readIfExists(join(projectDir, ".gitignore"));
  const ignored = /^\/?node_modules\/?$/m.test(gitignore);
  const text = `${withNewline(gitignore)}node_modules/\n`;
  return {
    changes: ignored ? [] : [{ path: ".gitignore", text, summary: "added node_modules/" }],
    install: ["npm", "install", "-D", STANDARDS_SOURCE],
  };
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
  const standards = standardsInstall(projectDir);
  return {
    changes: [pyprojectChange, requirements, ...standards.changes].filter(
      (change) => change !== null,
    ),
    ...(standards.install && { install: standards.install }),
    todo: [
      toolsInstalled()
        ? null
        : `Install the gate's Python tools: ${python()} -m pip install -r requirements-dev.txt` +
          " (in the project's virtual environment, if it has one).",
      unpinned
        ? "Pin the tools in requirements-dev.txt (ruff==<version>), so every machine agrees."
        : null,
      ruffProblem(projectDir),
      hasTests ? null : "Add tests in tests/: the gate fails until there is one.",
    ].filter((item) => item !== null),
  };
}
