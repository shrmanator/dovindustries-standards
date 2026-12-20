/**
 * `update`: moves a project to the newest release of the standards. It reads
 * the newest version tag from GitHub, installs that release with the
 * project's package manager, then syncs with the copy it just installed, so
 * the rules, checklists and hooks are the new release's, not this one's.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { lastLines } from "./run-quietly.mjs";
import { INSTALL_FILES } from "./setup-eslint.mjs";
import { addDevCommand, standardsSource } from "./setup-javascript.mjs";
import { install, uncommitted } from "./setup.mjs";
import { RELEASES } from "./standards.mjs";
import { gateSettings, INSTALLED_CLI, STANDARDS_PKG } from "../hooks/gate-config.mjs";
import { assertProject, fail } from "./sync.mjs";

export const USAGE = `Usage: dovindustries-standards update [project-dir]

  Installs the newest release of the standards from GitHub with the project's
  package manager, then refreshes the project's rules, checklists and hooks
  from it. It changes nothing while package.json or the lockfile has changes
  git has not committed.
`;

const RELEASE_TAG = /\trefs\/tags\/v(\d+)\.(\d+)\.(\d+)$/;

/**
 * The newest release version in `git ls-remote --tags` output, such as
 * "0.15.0"; null when it lists none. Tags other than vX.Y.Z don't count.
 *
 * @param {string} listed
 * @returns {string | null}
 */
export function newestRelease(listed) {
  const versions = listed
    .split(/\r?\n/)
    .map((line) => line.match(RELEASE_TAG)?.slice(1).map(Number))
    .filter((parts) => parts !== undefined);
  const newer = (/** @type {number[]} */ a, /** @type {number[]} */ b) =>
    a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  return versions.sort(newer).at(-1)?.join(".") ?? null;
}

/**
 * Where the project installs the standards: the app's folder, when
 * dovindustries.json names one that has a package.json, else the root.
 *
 * @param {string} projectDir
 */
function installFolder(projectDir) {
  const settings = gateSettings(projectDir);
  const app =
    settings && !("error" in settings) ? resolve(projectDir, settings.folder) : projectDir;
  return existsSync(join(app, "package.json")) ? app : projectDir;
}

/** @param {string} dir @returns {string | null} */
function installedRelease(dir) {
  try {
    const manifest = join(dir, "node_modules", STANDARDS_PKG, "package.json");
    return JSON.parse(readFileSync(manifest, "utf8")).version ?? null;
  } catch {
    return null;
  }
}

/**
 * Installs `release` in the project, then syncs from the installed copy.
 *
 * @param {string} release Such as "0.15.0".
 * @param {string} projectDir
 * @returns {Promise<{ status: number, message: string }>}
 */
export async function updateTo(release, projectDir) {
  const dir = installFolder(projectDir);
  const problem = uncommitted(dir, INSTALL_FILES);
  if (problem) return { status: 1, message: `update changed nothing: ${problem}` };
  const before = installedRelease(dir);
  const installed = await install([...addDevCommand(dir), standardsSource(release)], dir);
  if (installed.todo) return { status: 1, message: installed.todo };
  const synced = spawnSync(process.execPath, [join(dir, INSTALLED_CLI), projectDir], {
    cwd: projectDir,
    stdio: "inherit",
  });
  if (synced.status !== 0)
    return { status: 1, message: `installed v${release}, but syncing its files failed` };
  const moved = before && before !== release ? `Moved from v${before} to v${release}` : null;
  return { status: 0, message: `${moved ?? `The project is on v${release}`}, the newest release.` };
}

/**
 * Reads the newest release from GitHub, then updates the project to it.
 *
 * @param {string[]} args
 */
export async function runUpdate(args) {
  if (args.includes("--help")) {
    process.stdout.write(USAGE);
    return;
  }
  if (args.some((arg) => arg.startsWith("-")) || args.length > 1)
    fail(`expected one project folder\n\n${USAGE}`);
  const projectDir = resolve(args[0] ?? process.cwd());
  assertProject(projectDir);
  const listed = spawnSync(
    "git",
    ["ls-remote", "--tags", "--refs", `https://github.com/${RELEASES}.git`],
    {
      encoding: "utf8",
    },
  );
  if (listed.status !== 0)
    fail(`could not read the releases from GitHub: ${lastLines(listed.stderr ?? "")}`);
  const release = newestRelease(listed.stdout);
  if (!release) fail("found no releases on GitHub");
  const { status, message } = await updateTo(release, projectDir);
  (status === 0 ? process.stdout : process.stderr).write(`${message}\n`);
  process.exitCode = status;
}
