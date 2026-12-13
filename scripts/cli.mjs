#!/usr/bin/env node
/** The `dovindustries-standards` command: sync by default, or `change-size`. */
import { runChangeSize } from "./change-size.mjs";
import { runSync } from "./sync.mjs";

const [command, ...rest] = process.argv.slice(2);

if (command === "change-size") {
  const { status, stdout = "", stderr = "" } = runChangeSize(rest);
  process.stdout.write(stdout);
  process.stderr.write(stderr ? `dovindustries-standards change-size: ${stderr}` : "");
  process.exitCode = status;
} else {
  runSync(process.argv.slice(2));
}
