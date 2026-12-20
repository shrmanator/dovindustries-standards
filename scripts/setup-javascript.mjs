/**
 * What a JavaScript or TypeScript project's gate is missing, as file changes.
 *
 * The project owns these files, so setup only adds: a package.json script or a
 * .prettierignore line that is already there is never changed. An ESLint
 * config is code, not data: setup may offer a new one, but never edits one.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ESLINT_PLUGINS, RULE_SET } from "./setup-eslint.mjs";
import { readIfExists, RELEASES, STANDARDS_PACKAGE, version, withNewline } from "./standards.mjs";

/**
 * What a package manager installs for a release: its tag on GitHub, since the
 * standards are proprietary and not on npm.
 *
 * @param {string} release Such as "0.15.0".
 */
export const standardsSource = (release) => `github:${RELEASES}#v${release}`;
// The same version as the command running now.
export const STANDARDS_SOURCE = standardsSource(version);
const LOCKFILES = [
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
];
const ADD_DEV = {
  pnpm: ["pnpm", "add", "-D"],
  yarn: ["yarn", "add", "-D"],
  npm: ["npm", "install", "-D"],
};
const ESLINT_CONFIG_FILE = /^eslint\.config\.[cm]?[jt]s$/;

/**
 * @typedef {{ path: string, text: string, summary: string }} FileChange
 * @typedef {{ changes: FileChange[], todo: string[], install?: string[], eslint?: string[] }} SetupPlan
 *   `install` is the command that installs the tools the gate needs, if any.
 *   `eslint` is the command that adds dev dependencies, when the project has no
 *   ESLint config and setup may offer one.
 * @typedef {{ name: string, command: string, tool: string, bin: string }} Script
 * @typedef {Record<string, string>} Names
 * @typedef {{ scripts?: Names, dependencies?: Names, devDependencies?: Names,
 *   packageManager?: string }} Manifest
 */

/**
 * The gate's scripts, with the tool each needs installed.
 *
 * @param {string} projectDir
 * @param {Names} dependencies
 * @returns {Script[]}
 */
function gateScripts(projectDir, dependencies) {
  // Next.js generates its route types; without them a fresh checkout fails tsc.
  const typecheck = "next" in dependencies ? "next typegen && tsc --noEmit" : "tsc --noEmit";
  return [
    { name: "format", command: "prettier --write .", tool: "prettier", bin: "prettier" },
    { name: "format:check", command: "prettier --check .", tool: "prettier", bin: "prettier" },
    ...(existsSync(join(projectDir, "tsconfig.json"))
      ? [{ name: "typecheck", command: typecheck, tool: "typescript", bin: "tsc" }]
      : []),
    { name: "lint", command: "eslint .", tool: "eslint", bin: "eslint" },
    { name: "test", command: "vitest run", tool: "vitest", bin: "vitest" },
    {
      name: "gate",
      command: "dovindustries-standards gate",
      tool: STANDARDS_PACKAGE,
      bin: "dovindustries-standards",
    },
  ];
}

/**
 * @param {string} projectDir
 * @param {string | undefined} declared package.json's packageManager, such as "pnpm@10.0.0".
 * @returns {keyof typeof ADD_DEV}
 */
function packageManager(projectDir, declared) {
  const byLockfile = LOCKFILES.find(([file]) => existsSync(join(projectDir, file)));
  const name = byLockfile?.[1] ?? (declared ?? "").split("@")[0];
  return name === "pnpm" || name === "yarn" ? name : "npm";
}

/**
 * The command that adds a dev dependency with the project's package manager;
 * npm when the project has no package.json, as a Python-only one may not.
 *
 * @param {string} projectDir
 * @returns {string[]}
 */
export function addDevCommand(projectDir) {
  let declared;
  try {
    declared = JSON.parse(readIfExists(join(projectDir, "package.json")) || "{}").packageManager;
  } catch {
    // An unreadable package.json names no package manager; the lockfile may.
  }
  return ADD_DEV[packageManager(projectDir, declared)];
}

/**
 * @param {string} projectDir
 * @param {string} formatCheck The project's format-check command.
 * @returns {FileChange | null}
 */
function prettierIgnore(projectDir, formatCheck) {
  if (!formatCheck.includes("prettier")) return null;
  const path = join(projectDir, ".prettierignore");
  const text = readIfExists(path);
  const present = new Set(text.split(/\r?\n/).map((line) => line.trim()));
  // The standards' copies and lockfiles belong to the tools that write them.
  const wanted = [
    ".dovindustries/",
    ...LOCKFILES.map(([file]) => file).filter((file) => existsSync(join(projectDir, file))),
  ].filter((line) => !present.has(line));
  if (!wanted.length) return null;
  return {
    path: ".prettierignore",
    text: `${withNewline(text)}${wanted.join("\n")}\n`,
    summary: `added ${wanted.join(", ")}`,
  };
}

/**
 * What the ESLint config lacks. With no config, `create` asks setup to offer
 * one; an existing config is the project's code, so setup only says what to
 * add to it.
 *
 * @param {string} projectDir
 * @param {string[]} addDev
 * @returns {{ create?: boolean, todo?: string }}
 */
function eslintPlan(projectDir, addDev) {
  const config = readdirSync(projectDir).find((name) => ESLINT_CONFIG_FILE.test(name));
  if (!config) return { create: true };
  if (readIfExists(join(projectDir, config)).includes(`${STANDARDS_PACKAGE}/eslint`)) return {};
  return {
    todo: `${config} does not use the shared rules yet. Install their plugins with \`${[...addDev, ...ESLINT_PLUGINS].join(" ")}\`, then add \`import standards from "${RULE_SET}";\` and \`{ extends: [standards] }\` last in its config list.`,
  };
}

/**
 * The project's package.json scripts, dependencies and .prettierignore, with
 * what setup would add.
 *
 * @param {string} projectDir
 * @returns {SetupPlan}
 */
export function planJavascript(projectDir) {
  const text = readFileSync(join(projectDir, "package.json"), "utf8");
  /** @type {Manifest} */
  const manifest = JSON.parse(text);
  /** @type {Record<string, string>} */
  const scripts = { ...manifest.scripts };
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };
  const gate = gateScripts(projectDir, dependencies);
  const added = gate.filter(({ name }) => !(name in scripts));
  for (const { name, command } of added) scripts[name] = command;

  // Every tool a gate script runs, whether setup added the script or not, plus
  // the standards package, which the ESLint config imports.
  const used = gate.filter(({ name, bin }) => scripts[name]?.includes(bin));
  const tools = [...new Set([...used.map(({ tool }) => tool), STANDARDS_PACKAGE])]
    .filter((tool) => !(tool in dependencies))
    .map((tool) => (tool === STANDARDS_PACKAGE ? STANDARDS_SOURCE : tool));
  const indent = text.match(/^[ \t]+(?=")/m)?.[0] ?? "  ";
  const changes = [
    added.length
      ? {
          path: "package.json",
          text: `${JSON.stringify({ ...manifest, scripts }, null, indent)}\n`,
          summary: `added scripts ${added.map(({ name }) => name).join(", ")}`,
        }
      : null,
    prettierIgnore(projectDir, scripts["format:check"] ?? ""),
  ].filter((change) => change !== null);
  const addDev = ADD_DEV[packageManager(projectDir, manifest.packageManager)];
  const eslint = eslintPlan(projectDir, addDev);
  return {
    changes,
    todo: eslint.todo ? [eslint.todo] : [],
    ...(tools.length && { install: [...addDev, ...tools] }),
    ...(eslint.create && { eslint: addDev }),
  };
}
