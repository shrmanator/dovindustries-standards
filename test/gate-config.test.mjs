import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { tempDir, write } from "./helpers.mjs";

describe("gate config: the pinned standards version", () => {
  test("reads the pinned version from config, package.json, or lockfile", async () => {
    const { pinnedVersion } = await import("../hooks/gate-config.mjs");

    assert.equal(pinnedVersion("v0.6.0", "nowhere"), "0.6.0");
    const dir = tempDir();
    write(dir, {
      "package.json": JSON.stringify({
        devDependencies: { "@dovindustries/standards": "0.6.0" },
      }),
    });
    assert.equal(pinnedVersion(undefined, dir), "0.6.0");
    assert.equal(pinnedVersion("not-a-version", tempDir()), null);
  });
});
