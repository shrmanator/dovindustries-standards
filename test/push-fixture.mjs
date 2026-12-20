/** A project for the push hook's tests, and the hook run as Claude Code runs it. */
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { git, REPO_ROOT, tempDir, write } from "./helpers.mjs";

export const HOOK = join(REPO_ROOT, "hooks/gate-before-push.mjs");
export const CONFIG = "dovindustries.json";
export const CLI = "node_modules/@dovindustries/standards/scripts/cli.mjs";

// Stands in for the installed standards: logs how it was run, and fails the
// commands named in the GATE_FAIL file, such as "gate" or "change-size".
export const FAKE_CLI = `import { appendFileSync, existsSync, readFileSync } from "node:fs";
const [command] = process.argv.slice(2);
appendFileSync(process.env.GATE_LOG, JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2) }) + "\\n");
const failing = existsSync(process.env.GATE_FAIL) ? readFileSync(process.env.GATE_FAIL, "utf8") : "";
if (failing.split(" ").includes(command)) {
  console.log(command + ": 2 problems in app/page.tsx");
  console.log("  3:7  error  Unexpected any  @typescript-eslint/no-explicit-any");
  process.exit(1);
}
`;

// A stand-in that passes slowly: one line, a pause, then another line.
export const SLOW_CLI = `console.log("slow: first");
const end = Date.now() + 3000;
while (Date.now() < end);
console.log("slow: second");
`;

/**
 * A repository whose app is in frontend/, on a branch one commit past main,
 * pinning the standards at `pin` in package.json, or nowhere when empty.
 */
export function project(pin = "0.6.0") {
  const dir = tempDir();
  write(dir, {
    ...(pin
      ? { "package.json": JSON.stringify({ devDependencies: { "@dovindustries/standards": pin } }) }
      : {}),
    [CONFIG]: JSON.stringify({
      workingDirectory: "frontend",
      format: "format:changed $BASE",
      lint: "lint:changed $BASE",
      branch: "main",
    }),
    [`frontend/${CLI}`]: FAKE_CLI,
    // A real install: the lockfile installs the package, so its version is
    // readable and matches the project pin unless a test says otherwise.
    "frontend/node_modules/@dovindustries/standards/package.json": JSON.stringify({
      version: "0.6.0",
    }),
  });
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "base");
  git(dir, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(dir, "commit", "-q", "--allow-empty", "-m", "change");
  return dir;
}

/** Runs the hook as Claude Code would, for one Bash command. */
export function hook(dir, command, { fail = "", env = {}, input = {} } = {}) {
  const log = join(dir, "gate.log");
  const failFlag = join(dir, "fail");
  write(dir, { fail });
  const result = spawnSync("node", [HOOK], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, ...input }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, GATE_LOG: log, GATE_FAIL: failFlag, ...env },
  });
  const runs = existsSync(log)
    ? readFileSync(log, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line))
    : [];
  return { ...result, runs };
}
