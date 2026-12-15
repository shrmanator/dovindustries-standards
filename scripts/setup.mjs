/**
 * `setup`: syncs the standards, then adds what the project's gate and CI are
 * missing.
 *
 * Sync owns `.dovindustries/` and may overwrite it. Setup touches files the
 * project owns, so it only adds what is missing and never changes what is
 * there; running it again changes nothing. It works out every change before
 * writing any, so a file it can't read leaves the project as it was.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { planJavascript } from "./setup-javascript.mjs";
import { planPython } from "./setup-python.mjs";
import { isPythonProject, readIfExists, version } from "./standards.mjs";
import { bear } from "./bear.mjs";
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
  };
}

/** @param {SetupPlan} result */
function report({ changes, todo }) {
  const lines = changes.length
    ? changes.map(({ path, summary }) => done(`${path}: ${summary}`))
    : [done("Nothing to set up: the gate's files are in place.")];
  if (todo.length) {
    lines.push("", paint("bold", "Next:"), ...todo.map((item, i) => `  ${i + 1}. ${item}`));
  }
  process.stdout.write(`\n${lines.join("\n")}\n`);
}

/** @param {string[]} args */
export function runSetup(args) {
  if (args.includes("--help")) {
    process.stdout.write(`Usage: dovindustries-standards setup [project-dir]

  Syncs the standards, then adds what the project's gate and CI are missing:
  package.json scripts and .prettierignore lines, or pyproject.toml tables and
  requirements-dev.txt lines, and the CI workflow. It never changes what is
  already there, and lists what is left to do by hand. Running it again
  changes nothing.
`);
    return;
  }
  const unknown = args.find((arg) => arg.startsWith("-"));
  if (unknown) fail(`unknown option ${unknown}`);
  if (args.length > 1) fail(`expected one project folder, got ${args.length}`);
  const projectDir = resolve(args[0] ?? process.cwd());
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
  report(result);
}
