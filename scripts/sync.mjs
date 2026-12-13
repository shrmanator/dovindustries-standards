/**
 * Copies the dovindustries standards into a project's `.claude/` folder, or
 * checks that the copy is current.
 *
 * Files are copied into the repo rather than loaded as a plugin because Claude
 * Code cloud sessions read a repo's `.claude/` folder but not the plugins its
 * settings list.
 */
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gateProblems } from "./gate.mjs";
import { hasCurrentHook, readSettings, withCurrentHook } from "./settings.mjs";
import { expectedFiles, outdatedFiles, staleFiles, version } from "./standards.mjs";

const SYNC_COMMAND = `npx github:shrmanator/dovindustries-standards#v${version}`;
const PROJECT_MARKERS = ["package.json", "pyproject.toml", ".git"];
export const USAGE = `Usage: dovindustries-standards [--check] [project-dir]
       dovindustries-standards change-size --base <ref> [--max <lines>]

  Copies the dovindustries standards into <project-dir>/.claude/ (default: the
  current folder) and registers the lint-on-write hook.

  --check   Change nothing; exit 1 if the project's copy is out of date or its
            quality gate is missing a check (for CI).
  --help    Show this message.

  change-size fails if a change is too big to review well. Run it with --help
  for details.
`;

/**
 * @param {string} message
 * @returns {never}
 */
function fail(message) {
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
function assertProject(projectDir) {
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
 * @typedef {{ projectDir: string, claudeDir: string, settingsPath: string,
 *   expected: Map<string, string> }} Plan
 */

/** @param {Plan} plan */
function check({ projectDir, claudeDir, settingsPath, expected }) {
  const problems = [
    ...outdatedFiles(claudeDir, expected).map(([path]) => `out of date: .claude/${path}`),
    ...staleFiles(claudeDir, expected).map(
      (path) => `no longer part of the standards: .claude/${path}`,
    ),
  ];
  if (!hasCurrentHook(settingsOrFail(settingsPath))) {
    problems.push("out of date: lint-on-write hook in .claude/settings.json");
  }
  const gate = gateProblems(projectDir);
  const advice = [
    problems.length && `To update, run: ${SYNC_COMMAND}`,
    gate.length && "Add the missing checks; see the rules file's quality gate.",
  ].filter(Boolean);
  if (problems.length || gate.length) {
    fail(`${[...problems, ...gate].join("\n")}\n\n${advice.join("\n")}`);
  }
  process.stdout.write(`dovindustries standards v${version} are up to date.\n`);
}

/** @param {Plan} plan */
function sync({ projectDir, claudeDir, settingsPath, expected }) {
  const settings = settingsOrFail(settingsPath); // validate before changing anything
  for (const [path, source] of outdatedFiles(claudeDir, expected)) {
    mkdirSync(dirname(join(claudeDir, path)), { recursive: true });
    copyFileSync(source, join(claudeDir, path));
  }
  for (const path of staleFiles(claudeDir, expected)) rmSync(join(claudeDir, path));
  if (!hasCurrentHook(settings)) {
    writeFileSync(settingsPath, `${JSON.stringify(withCurrentHook(settings), null, 2)}\n`);
  }
  process.stdout.write(`dovindustries standards v${version} copied into ${claudeDir}\n`);
  const gate = gateProblems(projectDir);
  if (gate.length) process.stdout.write(`\nStill to do:\n${gate.join("\n")}\n`);
}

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

  const claudeDir = join(options.projectDir, ".claude");
  const plan = {
    projectDir: options.projectDir,
    claudeDir,
    settingsPath: join(claudeDir, "settings.json"),
    expected: expectedFiles(options.projectDir),
  };
  if (options.check) check(plan);
  else sync(plan);
}
