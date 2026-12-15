/**
 * `setup`: syncs the standards, then adds what the project's gate and CI are
 * missing.
 *
 * Sync owns `.dovindustries/` and may overwrite it. Setup touches files the
 * project owns, so it only adds what is missing and never changes what is
 * there; running it again changes nothing. It works out every change before
 * writing any, so a file it can't read leaves the project as it was.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { askToCreate, createConfig, HOW_TO, INSTALL_FILES } from "./setup-eslint.mjs";
import { planJavascript } from "./setup-javascript.mjs";
import { planPython } from "./setup-python.mjs";
import { isPythonProject, readIfExists, version } from "./standards.mjs";
import { bear } from "./bear.mjs";
import { lastLines, runQuietly } from "./run-quietly.mjs";
import { withSpinner } from "./spinner.mjs";
import { done, paint } from "./style.mjs";
import { assertProject, fail, runSync } from "./sync.mjs";

const WORKFLOW = ".github/workflows/dovindustries.yml";
const REQUIRES_PYTHON = /requires-python\s*=\s*"[^"]*>=\s*(3\.\d+)/;

/** @typedef {import("./setup-javascript.mjs").SetupPlan} SetupPlan */

/**
 * The CI caller workflow, pinned to this version of the standards.
 *
 * @param {string} projectDir
 * @param {{ javascript: boolean, python: boolean }} languages
 */
function workflowText(projectDir, { javascript, python }) {
  const branch = readIfExists(join(projectDir, ".git/HEAD")).match(
    /^ref: refs\/heads\/(.+)$/m,
  )?.[1];
  const pythonVersion = readIfExists(join(projectDir, "pyproject.toml")).match(
    REQUIRES_PYTHON,
  )?.[1];
  const settings = [
    `      version: v${version}`,
    ...(javascript
      ? [
          "      # The Node version setup ran on. Pinned, so a new Node release can't change",
          "      # the tests under you; raise it on purpose, in its own change.",
          `      node-version: "${process.versions.node.split(".")[0]}"`,
        ]
      : []),
    ...(python && pythonVersion ? [`      python-version: "${pythonVersion}"`] : []),
  ];
  return `name: dovindustries

on:
  pull_request:
    # labeled/unlabeled: adding or removing the large-change label re-runs the size check.
    types: [opened, synchronize, reopened, labeled, unlabeled]
  push:
    branches: [${branch ?? "main"}]

jobs:
  gate:
    uses: shrmanator/dovindustries-standards/.github/workflows/gate.yml@v${version}
    with:
${settings.join("\n")}
`;
}

/**
 * @param {string} projectDir
 * @param {{ javascript: boolean, python: boolean }} languages
 * @returns {SetupPlan}
 */
function planWorkflow(projectDir, languages) {
  if (existsSync(join(projectDir, WORKFLOW))) return { changes: [], todo: [] };
  // The workflow belongs at the repository root, which may be above an app folder.
  if (!existsSync(join(projectDir, ".git"))) {
    return {
      changes: [],
      todo: [
        'Add the CI workflow: see "Add the CI checks" in docs/setup.md of the dovindustries-standards repo.',
      ],
    };
  }
  const text = workflowText(projectDir, languages);
  return { changes: [{ path: WORKFLOW, text, summary: "created" }], todo: [] };
}

/**
 * @param {string} projectDir
 * @returns {SetupPlan}
 */
function plan(projectDir) {
  const javascript = existsSync(join(projectDir, "package.json"));
  const python = isPythonProject(projectDir);
  const plans = [
    javascript ? planJavascript(projectDir) : null,
    python ? planPython(projectDir) : null,
    planWorkflow(projectDir, { javascript, python }),
  ].filter((part) => part !== null);
  return {
    changes: plans.flatMap((part) => part.changes),
    todo: plans.flatMap((part) => part.todo),
    install: plans.find((part) => part.install)?.install,
    eslint: plans.find((part) => part.eslint)?.eslint,
  };
}

/**
 * Runs the install, showing a spinner while it works; returns what to report:
 * a line saying it is done, or a "Next" item with the command to run again.
 *
 * @param {string[]} command Such as ["pnpm", "add", "-D", "prettier"].
 * @param {string} projectDir
 * @returns {Promise<{ done?: string, todo?: string }>}
 */
async function install(command, projectDir) {
  const tools = command.slice(command.indexOf("-D") + 1).join(", ");
  const result = await withSpinner(`Installing ${tools}`, () => runQuietly(command, projectDir));
  if (result.status === 0) return { done: `Installed ${tools}` };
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
  const paths = [...result.changes.map(({ path }) => path), ...installs];
  if (!paths.length) return;
  const status = spawnSync("git", ["status", "--porcelain", "--", ...paths], {
    cwd: projectDir,
    encoding: "utf8",
  });
  const dirty = status.status === 0 ? status.stdout.split("\n").filter(Boolean) : [];
  if (dirty.length) {
    const files = dirty.map((line) => line.slice(3)).join(", ");
    fail(
      `setup changed nothing: ${files} ${dirty.length > 1 ? "have" : "has"} changes git has not committed. Commit or stash them first, so git can undo whatever setup changes.`,
    );
  }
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

  Syncs the standards, then adds what the project's gate and CI are missing:
  package.json scripts and .prettierignore lines, or pyproject.toml tables and
  requirements-dev.txt lines, and the CI workflow, and installs the tools the
  gate needs with the project's package manager. With no ESLint config, it
  asks whether to add one with the shared rules. It never changes what is
  already there, and lists what is left to do by hand. Running it again
  changes nothing.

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
  process.stdout.write(bear(process.stdout));
  const create = Boolean(result.eslint) && !skipInstall && (await askToCreate());
  runSync([projectDir]);
  for (const { path, text } of result.changes) {
    mkdirSync(dirname(join(projectDir, path)), { recursive: true });
    writeFileSync(join(projectDir, path), text);
  }
  const installed = await installTools(result.install, { projectDir, skipInstall });
  report(result, [installed, await eslintStep(result.eslint, { projectDir, create, installed })]);
}
