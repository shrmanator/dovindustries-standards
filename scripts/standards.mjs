/**
 * What the standards put in a project's `.claude/` folder, and how to tell
 * whether a project's copy matches.
 *
 * Every managed path contains a `dovindustries-` name, so sync can update and
 * remove its own files without touching anything the project added.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CLAUDE_SOURCE = join(ROOT, "claude");
const RUFF_SOURCE = join(ROOT, "ruff", "ruff.toml");
const PYTHON_MARKERS = [
  "pyproject.toml",
  "ruff.toml",
  ".ruff.toml",
  "requirements.txt",
  "setup.py",
];

export const RUFF_COPY = "dovindustries-ruff.toml";
export const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

/** @param {string} path */
const toPosix = (path) => path.split(sep).join("/");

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

/** @param {string} path */
const isManaged = (path) => path.split("/").some((part) => part.startsWith("dovindustries-"));

/** @param {string} projectDir */
export function isPythonProject(projectDir) {
  return PYTHON_MARKERS.some((marker) => existsSync(join(projectDir, marker)));
}

/**
 * Map of path inside `.claude/` (posix) to the source file it is copied from.
 *
 * @param {string} projectDir
 * @returns {Map<string, string>}
 */
export function expectedFiles(projectDir) {
  const files = new Map(
    listFiles(CLAUDE_SOURCE).map((path) => [toPosix(relative(CLAUDE_SOURCE, path)), path]),
  );
  if (isPythonProject(projectDir)) files.set(RUFF_COPY, RUFF_SOURCE);
  return files;
}

/** Compares text the way git stores it, so CRLF checkouts are not "changed". */
/** @param {string} path */
const normalized = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

/**
 * Expected files whose copy in the project is missing or different.
 *
 * @param {string} claudeDir
 * @param {Map<string, string>} expected
 */
export function outdatedFiles(claudeDir, expected) {
  return [...expected].filter(([path, source]) => {
    const copy = join(claudeDir, path);
    return !existsSync(copy) || normalized(copy) !== normalized(source);
  });
}

/**
 * Managed files in the project that are no longer part of the standards.
 *
 * @param {string} claudeDir
 * @param {Map<string, string>} expected
 */
export function staleFiles(claudeDir, expected) {
  return listFiles(claudeDir)
    .map((path) => toPosix(relative(claudeDir, path)))
    .filter((path) => isManaged(path) && !expected.has(path));
}
