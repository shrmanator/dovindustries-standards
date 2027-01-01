#!/usr/bin/env node
/** The `dovindustries-standards` command: sync by default, or a named command. */
import { existsSync } from "node:fs";
import { runChangeNote } from "./change-note.mjs";
import { runChangeSize } from "./change-size.mjs";
import { runChangeTests } from "./change-tests.mjs";
import { runFileSize } from "./file-size.mjs";
import { runHook } from "./git-hook.mjs";
import { runImportCycles } from "./import-cycles.mjs";
import { runGate } from "./run-gate.mjs";
import { runSetup } from "./setup.mjs";
import { fail, runSync } from "./sync.mjs";
import { runTypeHints } from "./type-hints.mjs";
import { runUpdate } from "./update.mjs";

const CHECKS = new Map([
  ["change-size", runChangeSize],
  ["change-note", runChangeNote],
  ["change-tests", runChangeTests],
  ["file-size", runFileSize],
  ["type-hints", runTypeHints],
  ["import-cycles", runImportCycles],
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
} else if (command === "hook") {
  runHook();
} else if (command && /^\w[\w-]*$/.test(command) && !existsSync(command)) {
  // A word that is no folder here, such as "updat", is a mistyped command.
  fail(
    `unknown command "${command}". The commands are setup, update, hook, gate, change-size,` +
      " change-note, change-tests, file-size, type-hints and import-cycles; with no command, it syncs the project." +
      " Run it with --help for details.",
  );
} else {
  runSync(process.argv.slice(2));
}
