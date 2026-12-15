/**
 * `setup`: syncs the standards, then adds what the project's gate and CI are
 * missing.
 *
 * Sync owns `.dovindustries/` and may overwrite it. Setup touches files the
 * project owns, so it only adds what is missing and never changes what is
 * there; running it again changes nothing. It works out every change before
 * writing any, so a file it can't read leaves the project as it was.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { planJavascript } from "./setup-javascript.mjs";
import { planPython } from "./setup-python.mjs";
import { isPythonProject, readIfExists, version } from "./standards.mjs";
import { bear } from "./bear.mjs";
import { howToStart } from "./run-gate.mjs";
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
  const { file, args, shell } = howToStart(command);
  const result = await withSpinner(
    `Installing ${tools}`,
    () =>
      new Promise((resolveRun) => {
        const child = spawn(file, args, {
          cwd: projectDir,
          shell,
          stdio: ["ignore", "pipe", "pipe"],
        });
        let output = "";
        child.stdout.on("data", (chunk) => (output += chunk));
        child.stderr.on("data", (chunk) => (output += chunk));
        child.on("error", (error) => resolveRun({ status: 1, output: error.message }));
        child.on("close", (status) => resolveRun({ status, output }));
      }),
  );
  if (result.status === 0) return { done: `Installed ${tools}` };
  const reason = result.output.trim().split("\n").slice(-3).join(" ");
  return { todo: `Install the tools: ${command.join(" ")} (it failed: ${reason})` };
}

/**
 * @param {SetupPlan} result
 * @param {{ done?: string, todo?: string }} installed
 */
function report({ changes, todo: planned }, installed) {
  const todo = [...(installed.todo ? [installed.todo] : []), ...planned];
  const lines = [
    ...changes.map(({ path, summary }) => done(`${path}: ${summary}`)),
    ...(installed.done ? [done(installed.done)] : []),
  ];
  if (!lines.length) lines.push(done("Nothing to set up: the gate's files are in place."));
  if (todo.length) {
    lines.push("", paint("bold", "Next:"), ...todo.map((item, i) => `  ${i + 1}. ${item}`));
  }
  process.stdout.write(`\n${lines.join("\n")}\n`);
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
 * @param {string[]} args
 * @returns {Promise<void>}
 */
export async function runSetup(args) {
  if (args.includes("--help")) {
    process.stdout.write(`Usage: dovindustries-standards setup [project-dir]

  Syncs the standards, then adds what the project's gate and CI are missing:
  package.json scripts and .prettierignore lines, or pyproject.toml tables and
  requirements-dev.txt lines, and the CI workflow, and installs the tools the
  gate needs with the project's package manager. It never changes what is
  already there, and lists what is left to do by hand. Running it again
  changes nothing.

  --no-install   Leave installing the tools to you; setup says how.
`);
    return;
  }
  const { projectDir, skipInstall } = parseArgs(args);
  assertProject(projectDir);

  /** @type {SetupPlan} */
  let result;
  try {
    result = plan(projectDir);
  } catch (error) {
    fail(`setup changed nothing: ${error instanceof Error ? error.message : error}`);
  }
  process.stdout.write(bear(process.stdout));
  runSync([projectDir]);
  for (const { path, text } of result.changes) {
    mkdirSync(dirname(join(projectDir, path)), { recursive: true });
    writeFileSync(join(projectDir, path), text);
  }
  report(result, await installTools(result.install, { projectDir, skipInstall }));
}
