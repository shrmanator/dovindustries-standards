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

  test("reads the version tag of a GitHub install, but not a moving branch", async () => {
    const { pinnedVersion } = await import("../hooks/gate-config.mjs");
    /** @param {string} spec */
    const pinOf = (spec) => {
      const dir = tempDir();
      write(dir, {
        "package.json": JSON.stringify({ devDependencies: { "@dovindustries/standards": spec } }),
      });
      return pinnedVersion(undefined, dir);
    };

    assert.equal(pinOf("github:shrmanator/dovindustries-standards#v0.15.0"), "0.15.0");
    assert.equal(pinOf("github:shrmanator/dovindustries-standards#master"), null);
    assert.equal(pinOf("github:shrmanator/dovindustries-standards"), null);
  });
});
