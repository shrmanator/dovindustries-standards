/**
 * Puts the rules where agents read them: a marked section of the project's
 * `AGENTS.md`, plus a line in `CLAUDE.md` that loads `AGENTS.md`.
 *
 * Sync owns only the text between its markers and that one line. Everything
 * else in both files belongs to the project and is never changed.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RULES_SOURCE, normalized } from "./standards.mjs";

const START = "<!-- dovindustries-standards:start -->";
const END = "<!-- dovindustries-standards:end -->";
const NOTE =
  "<!-- Managed by dovindustries-standards. Change the shared repo, not this section. -->";
const CLAUDE_IMPORT = "@AGENTS.md";

/** @param {string} path */
const read = (path) => (existsSync(path) ? normalized(path) : null);

export function expectedSection() {
  return `${START}\n${NOTE}\n\n${normalized(RULES_SOURCE).trimEnd()}\n\n${END}`;
}

/**
 * The marked section of `text`, or why it can't be found safely.
 *
 * @param {string} text
 * @returns {{ section: string | null, error?: undefined } | { error: string }}
 */
function findSection(text) {
  const starts = text.split(START).length - 1;
  const ends = text.split(END).length - 1;
  if (starts === 0 && ends === 0) return { section: null };
  const start = text.indexOf(START);
  if (starts !== 1 || ends !== 1 || text.indexOf(END) < start) {
    return { error: "AGENTS.md has broken dovindustries-standards markers; fix them by hand" };
  }
  return { section: text.slice(start, text.indexOf(END) + END.length) };
}

/**
 * What is wrong with the project's instruction files; empty when current.
 *
 * @param {string} projectDir
 * @returns {{ problems: string[], error?: string }}
 */
export function instructionProblems(projectDir) {
  const agents = read(join(projectDir, "AGENTS.md"));
  const found = findSection(agents ?? "");
  if (found.error !== undefined) return { problems: [], error: found.error };
  const problems = found.section === expectedSection() ? [] : ["out of date: rules in AGENTS.md"];
  const claude = read(join(projectDir, "CLAUDE.md"));
  if (!claude?.split("\n").some((line) => line.trim() === CLAUDE_IMPORT)) {
    problems.push(`missing: the "${CLAUDE_IMPORT}" line in CLAUDE.md`);
  }
  return { problems };
}

/**
 * Writes the rules section and the CLAUDE.md line. Call after
 * `instructionProblems` has reported no error.
 *
 * @param {string} projectDir
 */
export function writeInstructions(projectDir) {
  const agentsPath = join(projectDir, "AGENTS.md");
  const agents = read(agentsPath);
  const found = agents === null ? { section: null } : findSection(agents);
  if (found.error !== undefined) throw new Error(found.error);
  const section = expectedSection();
  if (agents === null) {
    writeFileSync(agentsPath, `# AGENTS.md\n\n${section}\n`);
  } else if (found.section === null) {
    writeFileSync(agentsPath, `${agents.trimEnd()}\n\n${section}\n`);
  } else if (found.section !== section) {
    // A function, so `$` in the rules is never read as a replacement pattern.
    writeFileSync(
      agentsPath,
      agents.replace(found.section, () => section),
    );
  }

  const claudePath = join(projectDir, "CLAUDE.md");
  const claude = read(claudePath);
  if (claude === null) writeFileSync(claudePath, `${CLAUDE_IMPORT}\n`);
  else if (!claude.split("\n").some((line) => line.trim() === CLAUDE_IMPORT)) {
    writeFileSync(claudePath, `${CLAUDE_IMPORT}\n\n${claude}`);
  }
}
