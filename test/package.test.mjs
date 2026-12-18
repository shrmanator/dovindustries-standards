import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "./helpers.mjs";

const manifest = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));

test("the package is proprietary, and npm refuses to publish it", () => {
  assert.equal(manifest.private, true, "npm publishes only a package that isn't private");
  assert.equal(manifest.license, "SEE LICENSE IN LICENSE");
  assert.equal(manifest.publishConfig, undefined);
  assert.match(readFileSync(join(REPO_ROOT, "LICENSE"), "utf8"), /^Proprietary\./);
});

test("the published package holds what projects run, and no tests", () => {
  const packed = spawnSync("npm", ["pack", "--dry-run", "--json"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  const files = JSON.parse(packed.stdout)[0].files.map(({ path }) => path);

  for (const path of [
    "LICENSE",
    "README.md",
    "scripts/cli.mjs",
    "hooks/gate-before-push.mjs",
    "hooks/run-check.mjs",
    "eslint/index.mjs",
    "ruff/ruff.toml",
    "standards/rules.md",
  ]) {
    assert.ok(files.includes(path), path);
  }
  assert.ok(!files.some((path) => path.startsWith("test/")), "no tests in the package");
});
