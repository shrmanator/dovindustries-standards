/**
 * Guards the paths the standards write and delete in a project against
 * symbolic links, which would carry those writes and deletions outside it.
 */
import { lstatSync } from "node:fs";
import { join } from "node:path";

/**
 * The first part of `path` under `projectDir` that is a symbolic link (or a
 * Windows junction), such as `.dovindustries`; null when none is, including
 * where the path doesn't exist yet.
 *
 * @param {string} projectDir
 * @param {string} path Relative to `projectDir`, with `/` or `\` separators.
 * @returns {string | null}
 */
export function linkOnPath(projectDir, path) {
  const parts = path.split(/[\\/]/).filter(Boolean);
  for (let i = 1; i <= parts.length; i += 1) {
    const prefix = parts.slice(0, i).join("/");
    try {
      if (lstatSync(join(projectDir, prefix)).isSymbolicLink()) return prefix;
    } catch {
      return null; // Not there yet: nothing further along can be a link.
    }
  }
  return null;
}

/**
 * Why the standards won't write or delete `paths` in the project: the first
 * link on the way to one of them; null when there is none.
 *
 * @param {string} projectDir
 * @param {Iterable<string>} paths
 */
export function linkProblem(projectDir, paths) {
  for (const path of paths) {
    const link = linkOnPath(projectDir, path);
    if (link) {
      return (
        `${link} is a link to somewhere else, so writing or deleting the standards' files` +
        ` there could change files outside this project. Make it a plain folder or file, then run this again.`
      );
    }
  }
  return null;
}
