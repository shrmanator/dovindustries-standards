/**
 * The package.json script that gives a fresh clone its push check.
 *
 * `.git/hooks` isn't committed, so a new clone has no push check, and nothing
 * stops a bad push from it. Package managers run this script once they have
 * installed a project's packages, which the checks need before they can run.
 */
import { writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { hasOwnPushHook } from "./git-hook.mjs";
import { installFolder, withScripts } from "./manifest.mjs";
import { readIfExists, STANDARDS_PACKAGE, toPosix } from "./standards.mjs";

const COMMAND = "dovindustries-standards hook";
/** An install without dev dependencies lacks the command, and must still succeed. */
export const HOOK_SCRIPT = `${COMMAND} || exit 0`;

/** @param {string} text @returns {import("./setup-javascript.mjs").Manifest} */
function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {}; // No package.json, or a broken one, which the gate reports.
  }
}

/**
 * The scripts that run after an install, the one to add first. `prepare`
 * doesn't run for those who install the project as a package; Yarn 2 and
 * later, whose lockfiles have this entry, never run it on install.
 *
 * @param {string} dir
 */
const installScripts = (dir) =>
  readIfExists(join(dir, "yarn.lock")).includes("__metadata:")
    ? ["postinstall", "install"]
    : ["prepare", "postinstall", "install"];

/**
 * What the project's package.json needs so that a fresh clone gets its push
 * check: new text for it, or, where that script already runs something else,
 * what the person should add. null when it needs nothing, including where the
 * project runs a push hook of its own.
 *
 * @param {string} projectDir
 * @returns {{ path: string, name: string, text?: string, todo?: string } | null}
 */
export function neededHookScript(projectDir) {
  const dir = installFolder(projectDir);
  const text = readIfExists(join(dir, "package.json"));
  const { scripts = {}, dependencies, devDependencies } = parse(text);
  if (!(STANDARDS_PACKAGE in { ...dependencies, ...devDependencies })) return null;
  const names = installScripts(dir);
  if (names.some((script) => scripts[script]?.includes(COMMAND))) return null;
  if (hasOwnPushHook(projectDir)) return null;
  const [name] = names;
  const path = toPosix(relative(projectDir, join(dir, "package.json")));
  if (!scripts[name]) {
    return { path, name, text: withScripts(text, { ...scripts, [name]: HOOK_SCRIPT }) };
  }
  const todo = `${path}: add \`&& (${HOOK_SCRIPT})\` to the end of its ${name} script, so that installing packages gives a fresh clone its push check.`;
  return { path, name, todo };
}

/**
 * Adds the script where it is missing; returns what to report.
 *
 * @param {string} projectDir
 * @returns {{ done?: string, todo?: string }}
 */
export function addHookScript(projectDir) {
  const needed = neededHookScript(projectDir);
  if (!needed?.text) return { todo: needed?.todo };
  writeFileSync(join(projectDir, needed.path), needed.text);
  return {
    done: `${needed.path}: added a ${needed.name} script, so that installing packages gives a fresh clone its push check`,
  };
}
