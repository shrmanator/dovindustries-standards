/**
 * Fails when a change adds a circular import between the project's Python
 * files. ESLint has a rule for this in TypeScript; Ruff has none, but it lists
 * which file imports which.
 *
 * Only circles the change adds count. Old projects often have some, and
 * breaking one up is a change of its own.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { changedPythonCommand } from "./changed-python.mjs";
import { runRuff, usesRuff } from "./ruff.mjs";
import { toPosix } from "./standards.mjs";

export const USAGE = `Usage: dovindustries-standards import-cycles --base <ref>

  Fails if the change from <ref> to HEAD adds a circular import between Python
  files, even one inside a function. Imports under \`if TYPE_CHECKING:\` don't
  count, nor do circles that were there before. Files where the project doesn't
  use Ruff, which lists the imports, are left out.
`;

/** @typedef {Map<string, string[]>} Imports Each file, with the project's files it imports. */

/**
 * Runs git and returns what it printed; throws if it fails.
 *
 * @param {string[]} args
 * @param {{ input?: string, env?: NodeJS.ProcessEnv }} [options]
 */
function git(args, options = {}) {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.status !== 0) throw new Error(`git failed: ${result.stderr?.trim()}`);
  return result.stdout;
}

/**
 * Copies files as they are at `commit` into `folder`, and returns their paths.
 * They go through an index of their own, so the repository isn't touched. A
 * symbolic link becomes a plain file, so nothing done to the copies can reach
 * a file outside them.
 *
 * @param {string} commit
 * @param {string[]} names Such as "*.py".
 * @param {string} folder
 */
function copyFiles(commit, names, folder) {
  const env = { ...process.env, GIT_INDEX_FILE: `${folder}.index` };
  git(["read-tree", commit], { env });
  const input = git(["ls-files", "-z", "--", ...names], { env });
  const checkout = ["checkout-index", "-z", "--stdin", `--prefix=${toPosix(folder)}/`];
  git(["-c", "core.symlinks=false", ...checkout], { env, input });
  return input.split("\0").filter(Boolean);
}

/** The flag for typing-only imports, as in `t.TYPE_CHECKING`, which Ruff knows only by itself. */
const TYPING_FLAG = /\b\w+\.TYPE_CHECKING\b/g;

/** @param {string} path A Python file, where the flag is to stand by itself. */
function simplifyTypingFlag(path) {
  const source = readFileSync(path, "utf8");
  const simplified = source.replace(TYPING_FLAG, "TYPE_CHECKING");
  if (simplified !== source) writeFileSync(path, simplified);
}

/**
 * What Ruff says imports what.
 *
 * @param {string} folder
 * @returns {Imports}
 */
function readImports(folder) {
  const listed = runRuff(["analyze", "graph", "--no-type-checking-imports", "."], folder);
  if (!listed.passed) {
    const tooOld = listed.failure.includes("unexpected argument");
    throw new Error(tooOld ? "the project's Ruff is too old for this. Update it." : listed.failure);
  }
  /** @type {Record<string, string[]>} */
  const imports = JSON.parse(listed.output || "{}"); // It prints nothing for a folder with no Python.
  return new Map(
    Object.entries(imports).map(([file, targets]) => [toPosix(file), targets.map(toPosix)]),
  );
}

/**
 * What imports what at `commit`, read with today's Ruff settings, so that two
 * commits differ only in their code. `.pyi` stubs are left out: they describe a
 * module, and never run.
 *
 * @param {string} commit
 * @returns {Imports}
 */
function importsAt(commit) {
  const temporary = mkdtempSync(join(tmpdir(), "dovindustries-"));
  const folder = join(temporary, "project");
  try {
    mkdirSync(folder);
    const files = copyFiles(commit, ["*.py"], folder);
    files.forEach((file) => simplifyTypingFlag(join(folder, file)));
    copyFiles("HEAD", ["*.toml"], folder);
    return readImports(folder);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

/**
 * The files the change renamed: new path to old path.
 *
 * @param {string} commit
 */
function renamedSince(commit) {
  const listed = git(["diff", "--name-status", "-z", "-M", "--diff-filter=R", commit, "HEAD"]);
  // Each rename is three fields: how alike the two are, the old path, the new.
  const fields = listed.split("\0");
  /** @type {Map<string, string>} */
  const renamed = new Map();
  for (let i = 0; i + 2 < fields.length; i += 3) renamed.set(fields[i + 2], fields[i + 1]);
  return renamed;
}

/**
 * The shortest way from one file to another by following imports, both
 * included, or null when there is none.
 *
 * @param {Imports} imports
 * @param {string} from
 * @param {string} to
 * @returns {string[] | null}
 */
function wayBetween(imports, from, to) {
  /** @type {Map<string, string | null>} Each file reached, and the one it was reached from. */
  const reachedFrom = new Map([[from, null]]);
  for (const file of reachedFrom.keys()) {
    if (file === to) {
      const way = [];
      for (
        let step = /** @type {string | null} */ (file);
        step;
        step = reachedFrom.get(step) ?? null
      ) {
        way.unshift(step);
      }
      return way;
    }
    for (const next of imports.get(file) ?? []) {
      if (!reachedFrom.has(next)) reachedFrom.set(next, file);
    }
  }
  return null;
}

/**
 * Every import in `files` that leads back to the file it is in.
 *
 * @param {Imports} imports
 * @param {string[]} files
 */
function circularImports(imports, files) {
  return files.flatMap((file) =>
    (imports.get(file) ?? []).flatMap((target) => {
      const back = target === file ? null : wayBetween(imports, target, file);
      return back ? [{ file, target, circle: [file, ...back] }] : [];
    }),
  );
}

/**
 * The circular imports the change adds, each circle once.
 *
 * @param {string[]} changed
 * @param {string} base
 */
function newCircles(changed, base) {
  const files = changed.filter(usesRuff);
  const circular = files.length ? circularImports(importsAt("HEAD"), files) : [];
  // Nearly every change stops here, without a look at how things were.
  if (!circular.length) return [];
  const start = git(["merge-base", base, "HEAD"]).trim();
  const before = importsAt(start);
  const renamed = renamedSince(start);
  const oldName = (/** @type {string} */ path) => renamed.get(path) ?? path;
  const added = circular.filter(
    ({ file, target }) => !before.get(oldName(file))?.includes(oldName(target)),
  );
  // The same circle can start at any of its files.
  const circles = new Map(added.map(({ circle }) => [[...new Set(circle)].sort().join(), circle]));
  return [...circles.values()].map((circle) => `new circular import: ${circle.join(" -> ")}`);
}

/** Runs the command; returns the exit status and what to print. */
export const runImportCycles = changedPythonCommand({
  usage: USAGE,
  passed: "The change adds no circular import between Python files.\n",
  check: (changed, base) => {
    try {
      return newCircles(changed, base);
    } catch (error) {
      return [error instanceof Error ? error.message : String(error)];
    }
  },
});
