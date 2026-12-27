/**
 * Finds the setup nearest a file, so an app in a subfolder is checked with its
 * own.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * The folders from the file's own up to `top`, nearest first.
 *
 * @param {string} file A file inside `top`.
 * @param {string} top
 */
export function foldersUp(file, top) {
  let dir = dirname(file);
  const folders = [dir];
  while (dir !== top && dir !== dirname(dir)) {
    dir = dirname(dir);
    folders.push(dir);
  }
  return folders;
}

/** @param {string} dir True when this folder sets Ruff up. */
export function hasRuffConfig(dir) {
  if (existsSync(join(dir, "ruff.toml")) || existsSync(join(dir, ".ruff.toml"))) return true;
  const pyproject = join(dir, "pyproject.toml");
  return existsSync(pyproject) && readFileSync(pyproject, "utf8").includes("[tool.ruff");
}
