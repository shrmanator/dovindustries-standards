/**
 * Runs one check with its output streamed live, so a long check shows it is
 * working instead of looking stuck. Every line carries the check's name and
 * the elapsed time; the whole output is also kept for the failure report.
 */
import { spawn, spawnSync } from "node:child_process";

/** @typedef {{ file: string, args: string[] }} Runner */
/** @typedef {{ name: string, args: string[], cwd: string }} Check */
/** @typedef {{ status: number | null, stdout: string, stderr: string, error?: unknown }} CheckResult */

/**
 * @param {string} name
 * @param {number} start
 */
const tag = (name, start) => `[gate:${name} +${((Date.now() - start) / 1000).toFixed(1)}s]`;

/**
 * The environment for a check: this one without the variables that name a
 * repository, which git sets for its hooks. A check that kept them would run
 * every git command against the repository being pushed, even one a test runs
 * in a temporary folder. Git itself lists them; worked out once per run.
 *
 * @returns {NodeJS.ProcessEnv}
 */
function checkEnvironment() {
  if (!checkEnv) {
    const listed = spawnSync("git", ["rev-parse", "--local-env-vars"], { encoding: "utf8" });
    const names = new Set(listed.status === 0 ? listed.stdout.split(/\r?\n/) : []);
    checkEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !names.has(name)));
  }
  return checkEnv;
}

/** @type {NodeJS.ProcessEnv | undefined} */
let checkEnv;

/** Pids of the checks currently running, so a killed hook can take them with it. */
const active = new Set();

/** Whether stop signals already forward to the running checks. */
let armed = false;

/**
 * Whether the process group at `pid` still has a running member. A finished
 * process stays listed until its parent collects it, which this one can't do
 * while it waits here, so a group of only finished processes is not alive.
 *
 * @param {number} pid
 * @returns {boolean}
 */
export function groupAlive(pid) {
  try {
    process.kill(-pid, 0);
  } catch {
    return false; // No such group.
  }
  const listed = spawnSync("ps", ["-A", "-o", "pgid=", "-o", "stat="], { encoding: "utf8" });
  if (listed.status !== 0) return true;
  return listed.stdout.split("\n").some((line) => {
    const [group, state] = line.trim().split(/\s+/);
    return Number(group) === pid && !state?.startsWith("Z");
  });
}

/**
 * Kills `pid` with its whole child tree: the process group on POSIX, where
 * checks run detached in their own group, and the tree-kill flag on Windows.
 * POSIX first signals the group so the tree can finish; anything still
 * alive after a short wait gets SIGKILL. The group is then checked once
 * more, but this cannot prove every child stopped (a new process can run
 * after the check), so callers must not read survival as a guarantee.
 * A missing process is already gone, so it is not an error.
 *
 * @param {number} pid
 */
export function killTree(pid) {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(pid), "/t", "/f"], { stdio: "ignore" });
    return;
  }
  if (!askToStop(pid)) return;
  waitWhileAlive(pid);
  if (groupAlive(pid)) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      // Gone between the check and the kill; nothing left to force.
    }
  }
  // Verify the group is gone before returning: after SIGKILL the kernel
  // removes it on process exit, so no new process can appear in between.
  waitWhileAlive(pid);
  if (groupAlive(pid)) {
    throw new Error(`process group ${pid} still runs after SIGKILL`);
  }
}

/**
 * Sends SIGTERM to the group at `pid`, or to the single process when the
 * group is gone; false when neither is there.
 *
 * @param {number} pid
 * @returns {boolean}
 */
function askToStop(pid) {
  for (const target of [-pid, pid]) {
    try {
      process.kill(target, "SIGTERM");
      return true;
    } catch {
      // Gone; try the next target, or report that nothing was there.
    }
  }
  return false;
}

/**
 * Waits up to two seconds for the group at `pid` to end. A busy wait is
 * acceptable here: the hook is leaving.
 *
 * @param {number} pid
 */
function waitWhileAlive(pid) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline && groupAlive(pid)) {
    // Keep checking until the group ends or the time is up.
  }
}

/**
 * Kills every running check's whole tree; returns how many there were.
 *
 * @returns {number}
 */
export function killActiveChecks() {
  const pids = [...active];
  for (const pid of pids) {
    try {
      killTree(pid);
    } catch {
      // A group that survived SIGKILL cannot be forced from here; the
      // dying hook must still exit rather than hang on it.
    }
  }
  return pids.length;
}

/** Forwards stop signals to the running checks, then exits as signaled. */
function arm() {
  if (armed) return;
  armed = true;
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      killActiveChecks();
      process.exit(signal === "SIGINT" ? 130 : 143);
    });
  }
}

/**
 * Forwards `stream` to `write` line by line, each line tagged; resolves with
 * the whole text, including a final line without a newline, when it ends.
 *
 * @param {import("node:stream").Readable} stream
 * @param {(line: string) => void} write
 * @returns {Promise<string>}
 */
function forward(stream, write) {
  return new Promise((resolve) => {
    let text = "";
    let pending = "";
    stream.on("data", (chunk) => {
      text += chunk;
      const lines = (pending + chunk).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) write(line);
    });
    stream.on("end", () => {
      if (pending) write(pending);
      resolve(text);
    });
  });
}

/**
 * Runs the check, streaming its output live. Resolves with what spawnSync
 * would have returned, so callers keep their failure reports unchanged.
 *
 * @param {Runner} runner
 * @param {Check} check
 * @returns {Promise<CheckResult>}
 */
export function runCheck(runner, check) {
  arm();
  process.stderr.write(`dovindustries: ${check.name}…\n`);
  const start = Date.now();
  return new Promise((resolve) => {
    const child = spawn(runner.file, [...runner.args, ...check.args], {
      cwd: check.cwd,
      env: checkEnvironment(),
      stdio: ["ignore", "pipe", "pipe"],
      // Its own process group on POSIX, so killTree takes the whole tree.
      detached: process.platform !== "win32",
    });
    if (child.pid !== undefined) active.add(child.pid);
    let stdout = "";
    let stderr = "";
    let settled = false;
    /**
     * @param {number | null} status
     * @param {unknown} [error]
     */
    const done = (status, error) => {
      if (settled) return;
      settled = true;
      if (child.pid !== undefined) active.delete(child.pid);
      const seconds = ((Date.now() - start) / 1000).toFixed(1);
      const outcome = status === 0 ? "done" : "failed";
      process.stderr.write(`dovindustries: ${check.name} ${outcome} in ${seconds}s.\n`);
      resolve(error === undefined ? { status, stdout, stderr } : { status, stdout, stderr, error });
    };
    const watched = [
      forward(child.stdout, (line) => process.stderr.write(`${tag(check.name, start)} ${line}\n`)),
      forward(child.stderr, (line) => process.stderr.write(`${tag(check.name, start)} ${line}\n`)),
    ];
    watched[0].then((text) => (stdout = text));
    watched[1].then((text) => (stderr = text));
    child.on("error", (error) => done(null, error));
    child.on("close", (status) => {
      void Promise.all(watched).then(() => done(status));
    });
  });
}
