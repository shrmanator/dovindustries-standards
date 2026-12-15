import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { withSpinner } from "../scripts/spinner.mjs";

/** A stream that records what is written to it. */
const recorder = (isTTY) => {
  const writes = [];
  return { isTTY, writes, write: (text) => writes.push(text) };
};

describe("spinner", () => {
  test("animates for a person at a terminal, then clears its line", async () => {
    const stream = recorder(true);

    const result = await withSpinner("Installing", () => wait(250, "done"), { stream, env: {} });

    assert.equal(result, "done");
    assert.ok(stream.writes.length >= 3, "several frames drawn");
    assert.equal(new Set(stream.writes.slice(0, 3)).size, 3, "each frame differs");
    assert.equal(stream.writes.at(-1), "\r\u001b[2K", "the line is cleared at the end");
  });

  test("writes one plain line for programs, CI and screen readers", async () => {
    /** @type {Array<{ isTTY: boolean, env: NodeJS.ProcessEnv }>} */
    const readers = [
      { isTTY: false, env: {} },
      { isTTY: true, env: { CI: "true" } },
      { isTTY: true, env: { ACCESSIBLE: "1" } },
    ];
    for (const { isTTY, env } of readers) {
      const stream = recorder(isTTY);
      await withSpinner("Installing", () => wait(150), { stream, env });
      assert.deepEqual(stream.writes, ["Installing…\n"]);
    }
  });

  test("stops and clears when the work fails", async () => {
    const stream = recorder(true);
    const failing = () => wait(50).then(() => Promise.reject(new Error("no network")));

    await assert.rejects(withSpinner("Installing", failing, { stream, env: {} }), /no network/);
    assert.equal(stream.writes.at(-1), "\r\u001b[2K");
  });
});
