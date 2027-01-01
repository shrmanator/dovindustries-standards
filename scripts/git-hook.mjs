/**
 * Installs, in this clone, the git pre-push hook that runs the gate, so every
 * push is checked whatever agent or person makes it.
 *
 * `.git/hooks` belongs to the clone, not to the repository, so this only adds:
 * a pre-push hook that is already there, or a hooks folder the project chose
 * with `core.hooksPath`, is left alone, and sync says so. The hook is a
 * launcher for `.dovindustries/hooks/gate-before-push.mjs`, which sync keeps
 * current, so the launcher itself never changes.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { done } from "./style.mjs";

const SCRIPT = ".dovindustries/hooks/gate-before-push.mjs";

export const LAUNCHER = `#!/bin/sh
# Runs the dovindustries gate before every push. Added by dovindustries-standards
# sync; delete this file to stop it.
hook="$(git rev-parse --show-toplevel)/${SCRIPT}"
if [ ! -f "$hook" ]; then
  echo "dovindustries: $hook is missing, so the gate did not run before this push." >&2
  exit 0
fi
exec node "$hook" --git
`;

/**
 * @param {string} cwd
 * @param {string[]} args
 */
const git = (cwd, args) => spawnSync("git", args, { cwd, encoding: "utf8" });

/** The hooks folder the project chose, or "" for git's own. @param {string} projectDir */
const chosenFolder = (projectDir) =>
  (git(projectDir, ["config", "core.hooksPath"]).stdout ?? "").trim();

/** Where this clone keeps its pre-push hook; null outside a repository. @param {string} projectDir */
function pushHookPath(projectDir) {
  const found = git(projectDir, ["rev-parse", "--git-path", "hooks/pre-push"]);
  return found.status === 0 ? resolve(projectDir, found.stdout.trim()) : null;
}

/** @param {string} path True for a hook the standards didn't write. */
const isOwn = (path) =>
  existsSync(path) && !readFileSync(path, "utf8").includes("gate-before-push.mjs");

/**
 * True when a push from this clone runs a hook of the project's own, which the
 * standards leave alone.
 *
 * @param {string} projectDir
 */
export function hasOwnPushHook(projectDir) {
  const path = pushHookPath(projectDir);
  return Boolean(chosenFolder(projectDir)) || (path !== null && isOwn(path));
}

/**
 * Installs the hook; returns what to tell the person, or null when there is
 * nothing to say: no repository here, or the hook is already current.
 *
 * @param {string} projectDir
 * @returns {string | null}
 */
export function installGitHook(projectDir) {
  if (!existsSync(join(projectDir, ".git"))) return null;
  if (chosenFolder(projectDir)) {
    return `core.hooksPath is set, so the git pre-push hook was not added. To run the gate before every push, call ${SCRIPT} --git from your own pre-push hook.`;
  }
  const path = pushHookPath(projectDir);
  if (!path) return null;
  if (isOwn(path)) {
    return `Left your own git pre-push hook as it is, so the gate runs before a push only in Claude Code. To run it for every push, call ${SCRIPT} --git from that hook.`;
  }
  if (existsSync(path) && readFileSync(path, "utf8") === LAUNCHER) return null;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, LAUNCHER);
  chmodSync(path, 0o755);
  return done("Added a git pre-push hook: every check runs before each push from this clone.");
}

/**
 * The `hook` command, which a project's `prepare` script runs: gives the clone
 * it runs in its push check. Installs run it, so it does nothing, rather than
 * fail, where there is no clone, such as in a container's build.
 */
export function runHook() {
  const top = git(process.cwd(), ["rev-parse", "--show-toplevel"]);
  if (top.status !== 0 || !existsSync(join(top.stdout.trim(), SCRIPT))) return;
  const note = installGitHook(resolve(top.stdout.trim()));
  if (note) process.stdout.write(`${note}\n`);
}
