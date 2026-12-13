#!/usr/bin/env node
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
import { hasCurrentHook, readSettings, withCurrentHook } from "./settings.mjs";
import { expectedFiles, outdatedFiles, staleFiles, version } from "./standards.mjs";

const SYNC_COMMAND = `npx github:shrmanator/dovindustries-standards#v${version}`;
const PROJECT_MARKERS = ["package.json", "pyproject.toml", ".git"];
const USAGE = `Usage: dovindustries-standards [--check] [project-dir]

  Copies the dovindustries standards into <project-dir>/.claude/ (default: the
  current folder) and registers the lint-on-write hook.

  --check   Change nothing; exit 1 if the project's copy is out of date (for CI).
  --help    Show this message.
`;

function fail(message) {
  process.stderr.write(`dovindustries-standards: ${message}\n`);
  process.exit(1);
}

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

function settingsOrFail(path) {
  const { settings, error } = readSettings(path);
  if (error) fail(error);
  return settings;
}

function check({ claudeDir, settingsPath, expected }) {
  const problems = [
    ...outdatedFiles(claudeDir, expected).map(([path]) => `out of date: .claude/${path}`),
    ...staleFiles(claudeDir, expected).map(
      (path) => `no longer part of the standards: .claude/${path}`,
    ),
  ];
  if (!hasCurrentHook(settingsOrFail(settingsPath))) {
    problems.push("out of date: lint-on-write hook in .claude/settings.json");
  }
  if (problems.length) fail(`${problems.join("\n")}\n\nTo update, run: ${SYNC_COMMAND}`);
  process.stdout.write(`dovindustries standards v${version} are up to date.\n`);
}

function sync({ claudeDir, settingsPath, expected }) {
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
}

const options = parseArgs(process.argv.slice(2));
if (options.help) {
  process.stdout.write(USAGE);
  process.exit(0);
}
assertProject(options.projectDir);

const claudeDir = join(options.projectDir, ".claude");
const plan = {
  claudeDir,
  settingsPath: join(claudeDir, "settings.json"),
  expected: expectedFiles(options.projectDir),
};
if (options.check) check(plan);
else sync(plan);
