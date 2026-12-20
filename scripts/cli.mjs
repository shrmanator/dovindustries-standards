#!/usr/bin/env node
/** The `dovindustries-standards` command: sync by default, or a named command. */
import { runChangeSize } from "./change-size.mjs";
import { runFileSize } from "./file-size.mjs";
import { runGate } from "./run-gate.mjs";
import { runSetup } from "./setup.mjs";
import { runSync } from "./sync.mjs";
import { runUpdate } from "./update.mjs";

const CHECKS = new Map([
  ["change-size", runChangeSize],
  ["file-size", runFileSize],
  ["gate", runGate],
]);
const [command, ...rest] = process.argv.slice(2);
const runCheck = CHECKS.get(command);

if (runCheck) {
  const { status, stdout = "", stderr = "" } = runCheck(rest);
  process.stdout.write(stdout);
  process.stderr.write(stderr ? `dovindustries-standards ${command}: ${stderr}` : "");
  process.exitCode = status;
} else if (command === "setup") {
  await runSetup(rest);
} else if (command === "update") {
  await runUpdate(rest);
} else {
  runSync(process.argv.slice(2));
}
