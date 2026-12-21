/**
 * Reads gate settings and verifies the installed standards version against the
 * project's own pin, from the project's own files.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const CONFIG_FILE = "dovindustries.json";
export const PYTHON_MARKERS = [
  "pyproject.toml",
  "ruff.toml",
  ".ruff.toml",
  "requirements.txt",
  "setup.py",
];
export const STANDARDS_PKG = "@dovindustries/standards";
/** Where a project's installed copy of the standards puts its command. */
export const INSTALLED_CLI = `node_modules/${STANDARDS_PKG}/scripts/cli.mjs`;
const INSTALLS = [
  ["pnpm-lock.yaml", "pnpm install"],
  ["yarn.lock", "yarn install"],
  ["package-lock.json", "npm install"],
];

/** @typedef {{ folder: string, format: string, lint: string, branch: string }} GateSettings */

/**
 * @param {string} cwd
 * @param {string[]} args
 */
export const git = (cwd, args) => spawnSync("git", args, { cwd, encoding: "utf8" });

/**
 * The remote's default branch name, or "main" when none is set.
 *
 * @param {string} projectDir
 */
function defaultBranch(projectDir) {
  const head = git(projectDir, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]);
  if (head.status === 0) {
    const branch = head.stdout.trim().replace(/^origin\//, "");
    if (branch) return branch;
  }
  const found = ["main", "master"].find(
    (name) => git(projectDir, ["rev-parse", "--verify", "--quiet", `origin/${name}`]).status === 0,
  );
  return found ?? "main";
}

/**
 * Reads optional `dovindustries.json`, or `{ error }` when present but invalid.
 *
 * @param {string} projectDir
 * @returns {{ config: Record<string, unknown> | null } | { error: string }}
 */
function readProjectConfig(projectDir) {
  const path = join(projectDir, CONFIG_FILE);
  if (!existsSync(path)) return { config: null };
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { error: `${CONFIG_FILE} must be a JSON object` };
    }
    return { config: parsed };
  } catch (error) {
    return { error: `cannot read ${CONFIG_FILE}: ${/** @type {Error} */ (error).message}` };
  }
}

/** @param {Record<string, unknown>} config @param {string} key */
const stringOption = (config, key) =>
  typeof config[key] === "string" && config[key] ? /** @type {string} */ (config[key]) : undefined;

/** @param {string} projectDir True when it has a package.json or a Python project's marker. */
const hasProject = (projectDir) =>
  ["package.json", ...PYTHON_MARKERS].some((marker) => existsSync(join(projectDir, marker)));

/**
 * True when `folder`, from `projectDir`, leads outside it.
 *
 * @param {string} projectDir
 * @param {string} folder
 */
function outside(projectDir, folder) {
  const path = relative(projectDir, resolve(projectDir, folder));
  return isAbsolute(path) || path === ".." || path.startsWith(`..${sep}`);
}

/**
 * Gate settings from optional `dovindustries.json` and project defaults; null
 * when the folder has no config, `package.json`, or Python project markers.
 *
 * @param {string} projectDir
 * @returns {GateSettings | { error: string } | null}
 */
export function gateSettings(projectDir) {
  const loaded = readProjectConfig(projectDir);
  if ("error" in loaded) return loaded;
  if (loaded.config === null && !hasProject(projectDir)) return null;
  const config = loaded.config ?? {};
  const folder = stringOption(config, "workingDirectory") ?? ".";
  if (outside(projectDir, folder)) {
    return { error: `${CONFIG_FILE}: workingDirectory "${folder}" is outside the repository` };
  }
  return {
    folder,
    format: stringOption(config, "format") ?? "format:check",
    lint: stringOption(config, "lint") ?? "lint",
    branch: stringOption(config, "branch") ?? defaultBranch(projectDir),
  };
}

/**
 * A folder just below the root that holds a project, such as an app in
 * `frontend/`, for a root that has none of its own; null when there is none.
 *
 * @param {string} projectDir
 * @returns {string | null}
 */
export function nestedProject(projectDir) {
  const markers = ["package.json", ...PYTHON_MARKERS];
  const folders = readdirSync(projectDir, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules",
  );
  const found = folders.find(({ name }) =>
    markers.some((marker) => existsSync(join(projectDir, name, marker))),
  );
  return found?.name ?? null;
}

/** @param {string} appDir */
export const installCommand = (appDir) =>
  INSTALLS.find(([file]) => existsSync(join(appDir, file)))?.[1] ?? "npm install";

/** @param {string} packageDir @returns {string | null} */
function installedVersion(packageDir) {
  try {
    return JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")).version ?? null;
  } catch {
    return null;
  }
}

/** @param {string} dir @returns {string | null} */
function pinFromManifest(dir) {
  try {
    const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const spec =
      manifest.devDependencies?.[STANDARDS_PKG] ?? manifest.dependencies?.[STANDARDS_PKG];
    // An exact version, or a GitHub install pinned to a version tag.
    return typeof spec === "string" ? (spec.match(/(?:^|#)v?(\d+\.\d+\.\d+)$/)?.[1] ?? null) : null;
  } catch {
    return null;
  }
}

/** @param {string} dir @returns {string | null} */
function pinFromLockfile(dir) {
  try {
    const lock = JSON.parse(readFileSync(join(dir, "package-lock.json"), "utf8"));
    const version =
      lock.packages?.[`node_modules/${STANDARDS_PKG}`]?.version ??
      lock.dependencies?.[STANDARDS_PKG]?.version;
    return typeof version === "string" ? (version.match(/^(\d+\.\d+\.\d+)$/)?.[1] ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * The pinned standards version: an exact dependency or version tag in
 * `package.json`, else the version in `package-lock.json`.
 *
 * @param {string} projectDir
 * @param {string} [appDir]
 * @returns {string | null}
 */
export function pinnedVersion(projectDir, appDir = projectDir) {
  const dirs = [...new Set([projectDir, appDir])];
  return dirs.map(pinFromManifest).find(Boolean) ?? dirs.map(pinFromLockfile).find(Boolean) ?? null;
}

/**
 * Why the installed standards can't be trusted: they aren't the version the
 * project pins, or no pin can be read. Returns null when matched or in the
 * standards' own repository.
 *
 * @param {string} cli
 * @param {string} projectDir
 */
export function outdatedInstall(cli, projectDir) {
  if (!cli.includes("node_modules")) return null;
  const packageDir = dirname(dirname(cli));
  const appDir = resolve(packageDir, "../../..");
  const where = relative(projectDir, appDir) || "the project root";
  const pinned = pinnedVersion(projectDir, appDir);
  if (!pinned) {
    return (
      `This clone's ${STANDARDS_PKG} can't be verified: neither package.json nor package-lock.json` +
      ` pins an exact version, so the installed copy can't be proven current.` +
      ` Name an exact version or a version tag in package.json, then run` +
      ` \`${installCommand(appDir)}\` in ${where} and push again.\n`
    );
  }
  const installed = installedVersion(packageDir);
  if (!installed) {
    return (
      `This clone's installed ${STANDARDS_PKG} has no readable version, so it can't be proven to match` +
      ` the pinned v${pinned}. Run \`${installCommand(appDir)}\` in ${where} to reinstall the pinned` +
      ` copy, then push again.\n`
    );
  }
  if (installed === pinned) return null;
  return (
    `This clone has ${STANDARDS_PKG} installed v${installed}, but the project pins v${pinned},` +
    ` so the checks would run outdated rules. Run \`${installCommand(appDir)}\` in ${where},` +
    ` then push again.\n`
  );
}
