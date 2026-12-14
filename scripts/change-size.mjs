/**
 * Fails when a change is too big to review well. Counts lines added, plus a
 * quarter of lines removed (deleting code is quick to review, and should never
 * be discouraged), against a base. Leaves out files nobody reviews line by
 * line: lockfiles, files marked `linguist-generated` in `.gitattributes`, and
 * the standards' own copied files.
 */
import { spawnSync } from "node:child_process";

export const DEFAULT_MAX = 1000;
/** How much one removed line counts, against one added line. */
export const REMOVED_WEIGHT = 0.25;
const LOCKFILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lockb",
  "bun.lock",
  "poetry.lock",
  "uv.lock",
  "Pipfile.lock",
  "Cargo.lock",
  "go.sum",
]);

export const USAGE = `Usage: dovindustries-standards change-size --base <ref> [--max <lines>]

  Fails if the change from <ref> to HEAD is more than <lines> lines (default
  ${DEFAULT_MAX}). Added lines count in full and removed lines count a quarter.
  Lockfiles, files marked linguist-generated in .gitattributes, and the
  standards' copied files are not counted.
`;

/**
 * @typedef {{ path: string, added: number, removed: number }} FileChange
 * @typedef {{ base: string, max: number }} Options
 * @typedef {{ status: number, stdout?: string, stderr?: string }} Outcome
 */

/**
 * @param {string[]} args
 * @param {string} [input]
 * @returns {{ output: string, error?: undefined } | { error: string, output?: undefined }}
 */
function git(args, input) {
  const result = spawnSync("git", args, { encoding: "utf8", input, maxBuffer: 64 * 1024 * 1024 });
  if (result.error) return { error: `could not run git (${result.error.message})` };
  if (result.status !== 0) return { error: result.stderr.trim() || `git ${args[0]} failed` };
  return { output: result.stdout };
}

/**
 * @param {string[]} args
 * @returns {Options | { help: true } | { error: string }}
 */
export function parseArgs(args) {
  /** @type {{ base?: string, max: number }} */
  const options = { max: DEFAULT_MAX };
  for (let i = 0; i < args.length; i += 2) {
    const [flag, value] = [args[i], args[i + 1]];
    if (flag === "--help") return { help: true };
    if (!["--base", "--max"].includes(flag)) return { error: `unknown option ${flag}` };
    if (value === undefined || value.startsWith("--")) return { error: `${flag} needs a value` };
    if (flag === "--base") options.base = value;
    else options.max = Number(value);
  }
  if (!options.base) return { error: "--base is required" };
  if (!Number.isInteger(options.max) || options.max < 1) {
    return { error: "--max must be a whole number above 0" };
  }
  return { base: options.base, max: options.max };
}

/**
 * Parses `git diff --numstat -z`. A rename is "added\tremoved\t" followed by
 * the old and new paths as two more NUL-separated fields.
 *
 * @param {string} output
 * @returns {FileChange[]}
 */
export function parseNumstat(output) {
  const fields = output.split("\0");
  /** @type {FileChange[]} */
  const files = [];
  for (let i = 0; i < fields.length; i++) {
    if (!fields[i]) continue;
    const [added, removed, path] = fields[i].split("\t");
    const finalPath = path === "" ? fields[(i += 2)] : path;
    const binary = added === "-"; // git shows "-" for a binary file
    files.push({
      path: finalPath,
      added: binary ? 0 : Number(added),
      removed: binary ? 0 : Number(removed),
    });
  }
  return files;
}

/** @param {string} path */
/** @param {FileChange} file */
const weight = (file) => file.added + file.removed * REMOVED_WEIGHT;

/** @param {string} path */
const baseName = (path) => path.slice(path.lastIndexOf("/") + 1);
/** @param {string} path */
const isStandardsCopy = (path) =>
  path.startsWith(".dovindustries/") ||
  (path.startsWith(".claude/") && path.includes("dovindustries-"));

/**
 * The paths git marks `linguist-generated`, from `.gitattributes`.
 *
 * @param {string[]} paths
 * @returns {{ set: Set<string>, error?: undefined } | { error: string, set?: undefined }}
 */
function generatedPaths(paths) {
  if (!paths.length) return { set: new Set() };
  const attrs = git(["check-attr", "-z", "--stdin", "linguist-generated"], paths.join("\0"));
  if (attrs.error !== undefined) return { error: attrs.error };
  const fields = attrs.output.split("\0");
  /** @type {Set<string>} */
  const set = new Set();
  for (let i = 0; i + 2 < fields.length; i += 3) {
    if (["set", "true"].includes(fields[i + 2])) set.add(fields[i]);
  }
  return { set };
}

/**
 * Counted and skipped files for the change from `base` to HEAD.
 *
 * @param {string} base
 * @returns {{ counted: FileChange[], skipped: FileChange[], total: number, error?: undefined }
 *   | { error: string }}
 */
export function measure(base) {
  const diff = git(["diff", "--numstat", "-z", "-M", `${base}...HEAD`]);
  if (diff.error !== undefined) return { error: diff.error };
  const files = parseNumstat(diff.output);
  const generated = generatedPaths(files.map((file) => file.path));
  if (generated.error !== undefined) return { error: generated.error };
  const generatedSet = generated.set;
  /** @param {string} path */
  const skip = (path) =>
    LOCKFILES.has(baseName(path)) || isStandardsCopy(path) || generatedSet.has(path);
  const counted = files.filter((file) => !skip(file.path));
  return {
    counted,
    skipped: files.filter((file) => skip(file.path)),
    total: Math.ceil(counted.reduce((sum, file) => sum + weight(file), 0)),
  };
}

/**
 * @param {{ counted: FileChange[], total: number }} result
 * @param {number} max
 */
function report({ counted, total }, max) {
  const largest = [...counted]
    .sort((a, b) => weight(b) - weight(a))
    .slice(0, 5)
    .map((file) => `  +${file.added} -${file.removed}  ${file.path}`)
    .join("\n");
  return `${summary(counted, total, max)}. Largest files:\n${largest}`;
}

/**
 * @param {FileChange[]} counted
 * @param {number} total
 * @param {number} max
 */
function summary(counted, total, max) {
  const added = counted.reduce((sum, file) => sum + file.added, 0);
  const removed = counted.reduce((sum, file) => sum + file.removed, 0);
  return `${total} lines (${added} added, ${removed} removed at a quarter each; limit ${max})`;
}

/**
 * Runs the command; returns the exit status and what to print.
 *
 * @param {string[]} args
 * @returns {Outcome}
 */
export function runChangeSize(args) {
  const options = parseArgs(args);
  if ("help" in options) return { status: 0, stdout: USAGE };
  if ("error" in options) return { status: 1, stderr: `${options.error}\n\n${USAGE}` };
  const result = measure(options.base);
  if (result.error !== undefined) return { status: 1, stderr: `${result.error}\n` };
  if (result.total <= options.max) {
    return { status: 0, stdout: `${summary(result.counted, result.total, options.max)}. OK.\n` };
  }
  const advice =
    "Split it into smaller changes that each do one thing. Mark generated files" +
    " linguist-generated in .gitattributes so they are not counted. A change that" +
    " can't be split, such as a mechanical rename, takes the large-change label on" +
    " its pull request, or a `Large-change: <reason>` line in a commit message" +
    " before a push.";
  return { status: 1, stderr: `${report(result, options.max)}\n\n${advice}\n` };
}
