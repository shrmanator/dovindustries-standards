/**
 * `setup`: syncs the standards, then adds what the project's gate is missing.
 *
 * Sync owns `.dovindustries/` and may overwrite it. Setup touches files the
 * project owns, so it only adds what is missing and never changes what is
 * there, except Node types too old for the tools; running it again changes
 * nothing. It works out every change before writing any, so a file it can't
 * read leaves the project as it was.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { askToCreate, createConfig, HOW_TO, INSTALL_FILES } from "./setup-eslint.mjs";
import { planJavascript } from "./setup-javascript.mjs";
import { planPython } from "./setup-python.mjs";
import { isJavascriptProject, isPythonProject } from "./standards.mjs";
import { addHookScript, neededHookScript } from "./hook-script.mjs";
import { bear } from "./bear.mjs";
import { lastLines, runQuietly } from "./run-quietly.mjs";
import { withSpinner } from "./spinner.mjs";
import { done, paint } from "./style.mjs";
import { linkProblem } from "./links.mjs";
import { assertProject, fail, syncFiles } from "./sync.mjs";

/** @typedef {import("./setup-javascript.mjs").SetupPlan} SetupPlan */

/**
 * @param {string} projectDir
 * @returns {SetupPlan}
 */
function plan(projectDir) {
  const javascript = isJavascriptProject(projectDir);
  const python = isPythonProject(projectDir);
  const plans = [
    javascript ? planJavascript(projectDir) : null,
    python ? planPython(projectDir) : null,
  ].filter((part) => part !== null);
  return {
    changes: plans.flatMap((part) => part.changes),
    todo: plans.flatMap((part) => part.todo),
    install: plans.find((part) => part.install)?.install,
    eslint: plans.find((part) => part.eslint)?.eslint,
  };
}

/** The types of the Node in use, whose major version they share. */
const NODE_TYPES = `@types/node@${process.versions.node.split(".")[0]}`;
/** What npm says when a tool needs newer Node types than the project's dev dependency. */
const OLD_NODE_TYPES = /\bdev @types\/node@.* from the root project/;

/**
 * Runs the install, showing a spinner while it works; returns what to report:
 * a line saying it is done, or a "Next" item with the command to run again.
 *
 * npm installs nothing when the project's Node types are too old for one of
 * the tools, as a new Next.js project's can be. It then runs once more, moving
 * them to the Node in use.
 *
 * @param {string[]} command Such as ["pnpm", "add", "-D", "prettier"].
 * @param {string} projectDir
 * @returns {Promise<{ done?: string, todo?: string }>}
 */
export async function install(command, projectDir) {
  const tools = command.slice(command.indexOf("-D") + 1).join(", ");
  const result = await withSpinner(`Installing ${tools}`, () => runQuietly(command, projectDir));
  const moved = command.includes(NODE_TYPES);
  if (result.status === 0) {
    const why = moved ? " (the project's Node types were too old for the rest)" : "";
    return { done: `Installed ${tools}${why}` };
  }
  if (!moved && OLD_NODE_TYPES.test(result.output)) {
    return install([...command, NODE_TYPES], projectDir);
  }
  return {
    todo: `Install the tools: ${command.join(" ")} (it failed: ${lastLines(result.output)})`,
  };
}

/** @typedef {{ done?: string, todo?: string }} StepResult */

/**
 * @param {SetupPlan} result
 * @param {StepResult[]} steps What setup ran after writing its files, in order.
 */
function report({ changes, todo: planned }, steps) {
  const todo = [...steps.flatMap((step) => (step.todo ? [step.todo] : [])), ...planned];
  const lines = [
    ...changes.map(({ path, summary }) => done(`${path}: ${summary}`)),
    ...steps.flatMap((step) => (step.done ? [done(step.done)] : [])),
  ];
  if (!lines.length) lines.push(done("Nothing to set up: the gate's files are in place."));
  if (todo.length) {
    lines.push("", paint("bold", "Next:"), ...todo.map((item, i) => `  ${i + 1}. ${item}`));
  }
  process.stdout.write(`\n${lines.join("\n")}\n`);
}

/**
 * Stops before writing anything if a file setup would change has edits git
 * has not committed, so that git can always undo setup. Outside a git
 * repository there is nothing to check against.
 *
 * @param {string} projectDir
 * @param {SetupPlan} result
 */
function refuseUncommitted(projectDir, result) {
  const installs = result.install || result.eslint ? INSTALL_FILES : [];
  const script = neededHookScript(projectDir);
  const scripts = script?.text ? [script.path] : [];
  const changed = result.changes.map(({ path }) => path);
  const problem = uncommitted(projectDir, [...changed, ...installs, ...scripts]);
  if (problem) fail(`setup changed nothing: ${problem}`);
}

/**
 * Why a command that changes `paths` must not run: some have edits git has
 * not committed, which git could not undo apart from the command's. null when
 * none do, or outside a git repository, where there is nothing to check.
 *
 * @param {string} projectDir
 * @param {string[]} paths
 * @returns {string | null}
 */
export function uncommitted(projectDir, paths) {
  if (!paths.length) return null;
  const status = spawnSync("git", ["status", "--porcelain", "--", ...paths], {
    cwd: projectDir,
    encoding: "utf8",
  });
  const dirty = status.status === 0 ? status.stdout.split("\n").filter(Boolean) : [];
  if (!dirty.length) return null;
  const files = dirty.map((line) => line.slice(3)).join(", ");
  return `${files} ${dirty.length > 1 ? "have" : "has"} changes git has not committed. Commit or stash them first, so git can undo what this changes.`;
}

/**
 * The project folder, and whether to leave installing to the person.
 *
 * @param {string[]} args
 */
function parseArgs(args) {
  const folders = args.filter((arg) => arg !== "--no-install");
  const unknown = folders.find((arg) => arg.startsWith("-"));
  if (unknown) fail(`unknown option ${unknown}`);
  if (folders.length > 1) fail(`expected one project folder, got ${folders.length}`);
  return {
    projectDir: resolve(folders[0] ?? process.cwd()),
    skipInstall: args.includes("--no-install"),
  };
}

/**
 * Installs the tools the plan needs, or with --no-install, says how to.
 *
 * @param {string[] | undefined} command
 * @param {{ projectDir: string, skipInstall: boolean }} options
 * @returns {Promise<{ done?: string, todo?: string }>}
 */
async function installTools(command, { projectDir, skipInstall }) {
  if (!command) return {};
  if (skipInstall) return { todo: `Install the tools: ${command.join(" ")}` };
  return install(command, projectDir);
}

/**
 * Adds the shared ESLint config if the plan says the project has none and the
 * person said yes. The config loads the standards package, so it waits until
 * the tools have installed.
 *
 * @param {string[] | undefined} addDev
 * @param {{ projectDir: string, create: boolean, installed: StepResult }} options
 * @returns {Promise<StepResult>}
 */
export async function eslintStep(addDev, { projectDir, create, installed }) {
  if (!addDev) return {};
  if (create && !installed.todo) return createConfig(projectDir, addDev);
  const how = create
    ? "run setup again once the tools have installed"
    : "run setup at a terminal and answer yes";
  return { todo: `Add an ESLint config with the shared rules: ${how}, or ${HOW_TO}.` };
}

/** @returns {SetupPlan} */
function planOrFail(/** @type {string} */ projectDir) {
  try {
    return plan(projectDir);
  } catch (error) {
    return fail(`setup changed nothing: ${error instanceof Error ? error.message : error}`);
  }
}

const HELP = `Usage: dovindustries-standards setup [project-dir]

  Syncs the standards, then adds what the project's gate is missing:
  package.json scripts and .prettierignore lines, or pyproject.toml tables and
  requirements-dev.txt lines, and installs the tools the gate needs with the
  project's package manager. With no ESLint config, it asks whether to add one
  with the shared rules. It never changes what is already there, except an
  @types/node that npm finds too old for the tools, and lists what is left to do
  by hand. Running it again changes nothing.

  It stops before changing a file that has edits git has not committed, so
  git can undo everything it does.

  --no-install   Leave installing the tools to you; setup says how.
`;

/**
 * @param {string[]} args
 * @returns {Promise<void>}
 */
export async function runSetup(args) {
  if (args.includes("--help")) {
    process.stdout.write(HELP);
    return;
  }
  const { projectDir, skipInstall } = parseArgs(args);
  assertProject(projectDir);
  const result = planOrFail(projectDir);
  refuseUncommitted(projectDir, result);
  const linked = linkProblem(
    projectDir,
    result.changes.map(({ path }) => path),
  );
  if (linked) fail(`setup changed nothing: ${linked}`);
  process.stdout.write(bear(process.stdout));
  const create = Boolean(result.eslint) && !skipInstall && (await askToCreate());
  syncFiles(projectDir);
  for (const { path, text } of result.changes) {
    mkdirSync(dirname(join(projectDir, path)), { recursive: true });
    writeFileSync(join(projectDir, path), text);
  }
  const installed = await installTools(result.install, { projectDir, skipInstall });
  // package.json lists the standards only now, and the next step installs again.
  const hookScript = addHookScript(projectDir);
  const eslint = await eslintStep(result.eslint, { projectDir, create, installed });
  report(result, [installed, hookScript, eslint]);
}
