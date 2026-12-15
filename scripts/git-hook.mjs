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

/**
 * Installs the hook; returns what to tell the person, or null when there is
 * nothing to say: no repository here, or the hook is already current.
 *
 * @param {string} projectDir
 * @returns {string | null}
 */
export function installGitHook(projectDir) {
  if (!existsSync(join(projectDir, ".git"))) return null;
  if (git(projectDir, ["config", "core.hooksPath"]).stdout.trim()) {
    return `core.hooksPath is set, so the git pre-push hook was not added. To run the gate before every push, call ${SCRIPT} --git from your own pre-push hook.`;
  }
  const found = git(projectDir, ["rev-parse", "--git-path", "hooks/pre-push"]);
  if (found.status !== 0) return null;
  const path = resolve(projectDir, found.stdout.trim());
  if (existsSync(path)) {
    const text = readFileSync(path, "utf8");
    if (text === LAUNCHER) return null;
    if (!text.includes("gate-before-push.mjs")) {
      return `Left your own git pre-push hook as it is, so the gate runs before a push only in Claude Code. To run it for every push, call ${SCRIPT} --git from that hook.`;
    }
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, LAUNCHER);
  chmodSync(path, 0o755);
  return done("Added a git pre-push hook: every check runs before each push from this clone.");
}
