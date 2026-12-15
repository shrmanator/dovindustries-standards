import assert from "node:assert/strict";
import { test } from "node:test";
import { bear } from "../scripts/bear.mjs";

test("shows the bear to a person at a terminal", () => {
  assert.match(bear({ isTTY: true }), /#######\n/);
});

test("leaves the bear out for programs, files and CI", () => {
  assert.equal(bear({ isTTY: false }), "");
  assert.equal(bear({}), "");
});
