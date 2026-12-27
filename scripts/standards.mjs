/**
 * What the standards put in a project, and how to tell whether a project's
 * copy matches.
 *
 * Shared files go in `.dovindustries/`, where every agent and person can read
 * them. Sync owns everything in that folder, and nothing else except the
 * `dovindustries-` files older versions put in `.claude/`, which it removes.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PYTHON_MARKERS, STANDARDS_PKG } from "../hooks/gate-config.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Where the shared files go in a project. */
export const SHARED_DIR = ".dovindustries";
/** Older versions also wrote `dovindustries-` files here; sync removes them. */
const LEGACY_DIR = ".claude";

export const RULES_SOURCE = join(ROOT, "standards", "rules.md");
export const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

/** @param {string} path */
export const toPosix = (path) => path.split(sep).join("/");

/**
 * @param {string} dir
 * @returns {string[]}
 */
function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/**
 * Every file under `sourceDir`, keyed by its path under `projectDir`.
 *
 * @param {string} sourceDir
 * @param {string} projectDir
 * @returns {Array<[string, string]>}
 */
function mirror(sourceDir, projectDir) {
  const from = join(ROOT, sourceDir);
  return listFiles(from).map((path) => [`${projectDir}/${toPosix(relative(from, path))}`, path]);
}

/**
 * A file's text, or "" when it doesn't exist.
 *
 * @param {string} path
 */
export const readIfExists = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");

/**
 * Text that ends with a newline, so more lines can be appended. "" stays "".
 *
 * @param {string} text
 */
export const withNewline = (text) => (text && !text.endsWith("\n") ? `${text}\n` : text);

/** @param {string} projectDir */
export function isPythonProject(projectDir) {
  return PYTHON_MARKERS.some((marker) => existsSync(join(projectDir, marker)));
}

/** The standards' own package name. */
export const STANDARDS_PACKAGE = STANDARDS_PKG;
/** Where the releases live: each is a version tag on GitHub, not on npm. */
export const RELEASES = "shrmanator/dovindustries-standards";

/** Scripts only a JavaScript project's gate has. */
const JAVASCRIPT_SCRIPTS = ["lint", "format:check", "typecheck"];

/**
 * True when the project is a JavaScript one. A package.json alone makes it
 * one, except beside Python: setup gives a Python-only project a package.json
 * to install the standards, and it may gain a gate script or an npm tool such
 * as pyright. There it takes a sign of JavaScript code: a tsconfig.json, a
 * lint, format-check or typecheck script, or a runtime dependency.
 *
 * @param {string} projectDir
 */
export function isJavascriptProject(projectDir) {
  const path = join(projectDir, "package.json");
  if (!existsSync(path)) return false;
  if (!isPythonProject(projectDir) || existsSync(join(projectDir, "tsconfig.json"))) return true;
  try {
    const { scripts = {}, dependencies = {} } = JSON.parse(readFileSync(path, "utf8"));
    return JAVASCRIPT_SCRIPTS.some((name) => scripts[name]) || Object.keys(dependencies).length > 0;
  } catch {
    // Still a JavaScript project's, so the gate can say what is wrong with it.
    return true;
  }
}

/**
 * Map of project path (posix) to the source file it is copied from.
 *
 * @param {string} projectDir
 * @returns {Map<string, string>}
 */
export function expectedFiles(projectDir) {
  const files = new Map([
    ...mirror("standards/checklists", `${SHARED_DIR}/checklists`),
    ...mirror("hooks", `${SHARED_DIR}/hooks`),
  ]);
  if (isPythonProject(projectDir)) {
    files.set(`${SHARED_DIR}/ruff.toml`, join(ROOT, "ruff/ruff.toml"));
  }
  return files;
}

/**
 * True for a project path that sync owns.
 *
 * @param {string} path
 */
const isManaged = (path) =>
  path.startsWith(`${SHARED_DIR}/`) ||
  (path.startsWith(`${LEGACY_DIR}/`) &&
    path.split("/").some((part) => part.startsWith("dovindustries-")));

/**
 * Compares text the way git stores it, so CRLF checkouts are not "changed".
 *
 * @param {string} path
 */
export const normalized = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

/**
 * Expected files whose copy in the project is missing or different.
 *
 * @param {string} projectDir
 * @param {Map<string, string>} expected
 */
export function outdatedFiles(projectDir, expected) {
  return [...expected].filter(([path, source]) => {
    const copy = join(projectDir, path);
    return !existsSync(copy) || normalized(copy) !== normalized(source);
  });
}

/**
 * The paths git ignores, such as a tool's cache. Empty outside a repository.
 *
 * @param {string} projectDir
 * @param {string[]} paths
 */
function ignoredByGit(projectDir, paths) {
  if (!paths.length) return new Set();
  const result = spawnSync("git", ["check-ignore", "--stdin"], {
    cwd: projectDir,
    input: paths.join("\n"),
    encoding: "utf8",
  });
  return new Set(result.stdout?.split("\n").filter(Boolean) ?? []);
}

/**
 * Managed files in the project that are no longer part of the standards. A
 * file git ignores, such as a cache a tool writes beside its config, was never
 * part of them, so it is left alone.
 *
 * @param {string} projectDir
 * @param {Map<string, string>} expected
 */
export function staleFiles(projectDir, expected) {
  const candidates = [SHARED_DIR, LEGACY_DIR]
    .flatMap((root) => listFiles(join(projectDir, root)))
    .map((path) => toPosix(relative(projectDir, path)))
    .filter((path) => isManaged(path) && !expected.has(path));
  const ignored = ignoredByGit(projectDir, candidates);
  return candidates.filter((path) => !ignored.has(path));
}
