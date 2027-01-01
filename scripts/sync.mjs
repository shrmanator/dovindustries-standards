/**
 * Puts the dovindustries standards into a project, or checks that its copy is
 * current.
 *
 * Files are copied into the repo, rather than installed per machine, so every
 * agent and every session read the same version from the checkout.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { installGitHook } from "./git-hook.mjs";
import { addHookScript, neededHookScript } from "./hook-script.mjs";
import { linkProblem } from "./links.mjs";
import { done } from "./style.mjs";
import { instructionProblems, writeInstructions } from "./instructions.mjs";
import { hasCurrentHooks, readSettings, withCurrentHooks } from "./settings.mjs";
import { expectedFiles, outdatedFiles, SHARED_DIR, staleFiles, version } from "./standards.mjs";

// Runs the project's installed copy, never one fetched from the npm registry.
const SYNC_COMMAND = "npx --no dovindustries-standards";
const PROJECT_MARKERS = ["package.json", "pyproject.toml", ".git"];
export const USAGE = `Usage: dovindustries-standards [--check] [project-dir]
       dovindustries-standards setup [--no-install] [project-dir]
       dovindustries-standards update [project-dir]
       dovindustries-standards hook
       dovindustries-standards gate [--format "<script> [args]"] [--lint "<script> [args]"]
       dovindustries-standards change-size --base <ref> [--max <lines>]
       dovindustries-standards change-note --base <ref>
       dovindustries-standards change-tests --base <ref>
       dovindustries-standards file-size --base <ref>
       dovindustries-standards type-hints --base <ref>
       dovindustries-standards import-cycles --base <ref>

  Puts the dovindustries standards into <project-dir> (default: the current
  folder): the rules into AGENTS.md, the checklists and hooks into
  .dovindustries/, an "@AGENTS.md" line into CLAUDE.md (Claude Code does
  not read AGENTS.md when a CLAUDE.md exists), and two hooks into
  .claude/settings.json: lint each file as it is written, and run the gate
  before a push. Where package.json installs the standards, a "prepare" script
  there gives each fresh clone its push check when its packages are installed.

  --check   Change nothing; exit 1 if the project's copy is out of date.
            The gate command checks that the gate is complete.
  --help    Show this message.

  setup     Sync, then add what the project's gate is missing.
  update    Install the newest release from GitHub, then sync from it.
  hook      Give this clone its push check, as the "prepare" script does.

  Run setup, update, gate, change-size, change-note, change-tests, file-size,
  type-hints or import-cycles with --help for details.
`;

/**
 * @param {string} message
 * @returns {never}
 */
export function fail(message) {
  process.stderr.write(`dovindustries-standards: ${message}\n`);
  process.exit(1);
}

/** @param {string[]} args */
function parseArgs(args) {
  const flags = args.filter((arg) => arg.startsWith("-"));
  const unknown = flags.find((flag) => !["--check", "--help"].includes(flag));
  if (unknown) fail(`unknown option ${unknown}\n\n${USAGE}`);
  const positional = args.filter((arg) => !arg.startsWith("-"));
  if (positional.length > 1) fail(`expected one project folder, got ${positional.length}`);
  return {
    help: flags.includes("--help"),
    check: flags.includes("--check"),
    projectDir: resolve(positional[0] ?? process.cwd()),
  };
}

/** @param {string} projectDir */
export function assertProject(projectDir) {
  if (!existsSync(projectDir)) fail(`project folder not found: ${projectDir}`);
  if (projectDir === resolve(homedir())) fail("refusing to write into your home folder");
  if (!PROJECT_MARKERS.some((marker) => existsSync(join(projectDir, marker)))) {
    fail(`${projectDir} is not a project root (no ${PROJECT_MARKERS.join(", ")})`);
  }
  const claudeDir = join(projectDir, ".claude");
  if (existsSync(claudeDir) && !statSync(claudeDir).isDirectory()) {
    fail(`${claudeDir} exists but is not a folder`);
  }
}

/**
 * @param {string} path
 * @returns {import("./settings.mjs").Settings}
 */
function settingsOrFail(path) {
  const result = readSettings(path);
  if (result.error !== undefined) fail(result.error);
  return result.settings;
}

/**
 * @typedef {{ projectDir: string, settingsPath: string, expected: Map<string, string> }} Plan
 */

/**
 * The instruction files' problems, failing on markers sync can't safely edit.
 *
 * @param {string} projectDir
 */
function instructionsOrFail(projectDir) {
  const { problems, error } = instructionProblems(projectDir);
  if (error) fail(error);
  return problems;
}

/** @param {Plan} plan */
function check({ projectDir, settingsPath, expected }) {
  const problems = [
    ...instructionsOrFail(projectDir),
    ...outdatedFiles(projectDir, expected).map(([path]) => `out of date: ${path}`),
    ...staleFiles(projectDir, expected).map((path) => `no longer part of the standards: ${path}`),
  ];
  if (!hasCurrentHooks(settingsOrFail(settingsPath))) {
    problems.push("out of date: the hooks in .claude/settings.json");
  }
  const script = neededHookScript(projectDir);
  if (script?.text) {
    problems.push(
      `${script.path} has no ${script.name} script to give a fresh clone its push check`,
    );
  }
  const restore = `To restore them from the installed v${version}, run: ${SYNC_COMMAND}`;
  const report = [...(problems.length ? [problems.join("\n"), restore] : []), script?.todo];
  if (report.some(Boolean)) fail(report.filter(Boolean).join("\n\n"));
  process.stdout.write(`dovindustries standards v${version} are up to date.\n`);
}

/**
 * Removes a file, then each folder above it that is left empty and named
 * like one of the standards' own (`dovindustries-...`).
 *
 * @param {string} file
 */
function removeWithEmptyFolders(file) {
  rmSync(file);
  let dir = dirname(file);
  while (basename(dir).startsWith("dovindustries-") && readdirSync(dir).length === 0) {
    rmSync(dir, { recursive: true });
    dir = dirname(dir);
  }
}

/** @param {Plan} plan */
function sync({ projectDir, settingsPath, expected }) {
  // Validate everything before changing anything.
  const written = [SHARED_DIR, ".claude", "AGENTS.md", "CLAUDE.md", ...expected.keys()];
  written.push(relative(projectDir, settingsPath));
  const script = neededHookScript(projectDir);
  if (script?.text) written.push(script.path);
  const linked = linkProblem(projectDir, written);
  if (linked) fail(linked);
  const settings = settingsOrFail(settingsPath);
  instructionsOrFail(projectDir);
  for (const [path, source] of outdatedFiles(projectDir, expected)) {
    mkdirSync(dirname(join(projectDir, path)), { recursive: true });
    copyFileSync(source, join(projectDir, path));
  }
  for (const path of staleFiles(projectDir, expected))
    removeWithEmptyFolders(join(projectDir, path));
  writeInstructions(projectDir);
  if (!hasCurrentHooks(settings)) {
    mkdirSync(dirname(settingsPath), { recursive: true });
    writeFileSync(settingsPath, `${JSON.stringify(withCurrentHooks(settings), null, 2)}\n`);
  }
  // The clone's own git hook: local, never committed, so --check skips it.
  const hookNote = installGitHook(projectDir);
  process.stdout.write(`${done(`dovindustries standards v${version} added to ${projectDir}`)}\n`);
  if (hookNote) process.stdout.write(`${hookNote}\n`);
}

/** @param {string} projectDir @returns {Plan} */
const planFor = (projectDir) => ({
  projectDir,
  settingsPath: join(projectDir, ".claude", "settings.json"),
  expected: expectedFiles(projectDir),
});

/**
 * Copies the standards into a project, all but package.json's script, which
 * setup adds itself once it has installed them.
 *
 * @param {string} projectDir
 */
export const syncFiles = (projectDir) => sync(planFor(projectDir));

/**
 * Copies the standards into a project, or with --check, verifies them.
 *
 * @param {string[]} args
 */
export function runSync(args) {
  const options = parseArgs(args);
  if (options.help) {
    process.stdout.write(USAGE);
    return;
  }
  assertProject(options.projectDir);
  if (options.check) {
    check(planFor(options.projectDir));
    return;
  }
  syncFiles(options.projectDir);
  const script = addHookScript(options.projectDir);
  if (script.done) process.stdout.write(`${done(script.done)}\n`);
  if (script.todo) process.stdout.write(`${script.todo}\n`);
}
