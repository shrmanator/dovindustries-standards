import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import { tempDir } from "./helpers.mjs";

describe("run check", () => {
  test("hides git's repository settings from a check, so its git commands stay in its own folders", async () => {
    const { runCheck } = await import("../hooks/run-check.mjs");
    // Git sets this for its hooks. A check that inherited it would run every
    // git command, even one in a temporary folder, against this repository.
    process.env.GIT_DIR = join(tempDir(), "the-pushing-repository");
    try {
      const printDir = "process.stdout.write(process.env.GIT_DIR ?? 'unset')";
      const result = await runCheck(
        { file: process.execPath, args: ["-e", printDir] },
        { name: "env", args: [], cwd: tempDir() },
      );

      assert.equal(result.stdout, "unset");
    } finally {
      delete process.env.GIT_DIR;
    }
  });
});
