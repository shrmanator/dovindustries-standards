import assert from "node:assert/strict";
import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { strictProblems } from "../scripts/strict-typescript.mjs";
import { REPO_ROOT, runScript, tempDir, write } from "./helpers.mjs";

/** A tsconfig.json with these compiler options, over one source file. */
const tsconfig = (compilerOptions, rest = {}) =>
  JSON.stringify({ compilerOptions, include: ["src"], ...rest });

/** A project holding `files` and one source file, with the real TypeScript installed. */
function project(files) {
  const dir = tempDir();
  write(dir, { "package.json": "{}", "src/a.ts": "export const a = 1;\n", ...files });
  mkdirSync(join(dir, "node_modules"));
  symlinkSync(
    join(REPO_ROOT, "node_modules/typescript"),
    join(dir, "node_modules/typescript"),
    "junction", // On Windows, a link that needs no administrator.
  );
  return dir;
}

const problems = (files) => strictProblems(project(files)).join("\n");

/** The problems of a project whose TypeScript isn't strict by default, as older ones aren't. */
function problemsWithLenientDefault(compilerOptions, files = {}) {
  const dir = tempDir();
  write(dir, {
    "tsconfig.json": tsconfig(compilerOptions),
    ...files,
    "node_modules/typescript/package.json": JSON.stringify({ bin: { tsc: "tsc.js" } }),
    // Shows a config as it is written, and accepts any code.
    "node_modules/typescript/tsc.js": `const { readFileSync } = require("node:fs");
if (process.argv.includes("--showConfig")) console.log(readFileSync(process.argv.at(-1), "utf8"));
`,
  });
  return strictProblems(dir).join("\n");
}

describe("what counts as strict TypeScript", () => {
  test("turning it off, whole or in part, is a problem", () => {
    assert.match(problems({ "tsconfig.json": tsconfig({ strict: false }) }), /turns "strict" off/);
    for (const part of ["noImplicitAny", "strictNullChecks"]) {
      const found = problems({ "tsconfig.json": tsconfig({ strict: true, [part]: false }) });
      assert.match(found, new RegExp(`^quality gate: tsconfig\\.json turns "${part}" off`));
    }
  });

  test("on passes, as does a TypeScript that is strict by default", () => {
    assert.equal(problems({ "tsconfig.json": tsconfig({ strict: true }) }), "");
    assert.equal(problems({ "tsconfig.json": tsconfig({}) }), "");
  });

  test("it must be turned on for a TypeScript that isn't strict by default", () => {
    assert.match(problemsWithLenientDefault({}), /never turns "strict" on/);
    assert.equal(problemsWithLenientDefault({ strict: true }), "");
    const parts = { noImplicitAny: true, strictNullChecks: true };
    assert.equal(problemsWithLenientDefault(parts), "");
  });

  test("it may be off with the reason written on the same line", () => {
    const written = (...lines) =>
      problems({ "tsconfig.json": `{ "compilerOptions": {\n${lines.join("\n")}\n} }\n` });

    assert.equal(written('"strict": false, // 900 old errors to clear first'), "");
    assert.match(written('"strict": false, //'), /turns "strict" off/);
    assert.match(written('"strict": false, /* later */'), /turns "strict" off/);
    // Each setting needs its own.
    assert.match(
      written('"noImplicitAny": false, // untyped vendor code', '"strictNullChecks": false,'),
      /turns "strictNullChecks" off/,
    );
  });
});

describe("where strict TypeScript is checked", () => {
  test("in what the config inherits", () => {
    const base = { "base.json": JSON.stringify({ compilerOptions: { strict: false } }) };
    const inherits = (options) => tsconfig(options, { extends: "./base.json" });

    assert.match(problems({ ...base, "tsconfig.json": inherits({}) }), /turns "strict" off/);
    assert.equal(problems({ ...base, "tsconfig.json": inherits({ strict: true }) }), "");
  });

  test("in the configs a tsconfig.json hands over to", () => {
    const found = problems({
      "tsconfig.json": JSON.stringify({
        files: [],
        references: [{ path: "./tsconfig.app.json" }, { path: "./server" }],
      }),
      "tsconfig.app.json": tsconfig({ strict: false }),
      "server/tsconfig.json": tsconfig({ strictNullChecks: false }, { include: ["../src"] }),
    });

    assert.match(found, /tsconfig\.app\.json turns "strict" off/);
    assert.match(found, /server\/tsconfig\.json turns "strictNullChecks" off/);
  });

  test("not in a tsconfig.json that only hands over, with no files of its own", () => {
    const handsOver = {
      "tsconfig.json": JSON.stringify({ files: [], references: [{ path: "./tsconfig.app.json" }] }),
    };
    const app = (options) => ({ ...handsOver, "tsconfig.app.json": tsconfig(options) });

    assert.equal(problemsWithLenientDefault({}, app({ strict: true })), "");
    assert.match(
      problemsWithLenientDefault({}, app({})),
      /^quality gate: tsconfig\.app\.json never turns "strict" on/,
    );
  });

  test("not where TypeScript can't read the config: the type check says why", () => {
    const empty = tsconfig({ strict: false }, { include: ["none"] });
    assert.equal(problems({ "tsconfig.json": "{ not json" }), "");
    assert.equal(problems({ "tsconfig.json": empty }), "");
  });

  test("not with the machine's own TypeScript, when the project has none", () => {
    const uninstalled = tempDir();
    write(uninstalled, { "src/a.ts": "", "tsconfig.json": tsconfig({ strict: false }) });
    assert.deepEqual(strictProblems(uninstalled), []);
  });

  test("before the gate runs anything", () => {
    const names = ["format:check", "typecheck", "lint", "test"];
    const scripts = Object.fromEntries(names.map((name) => [name, "node -e 0"]));
    const gate = (strict) =>
      runScript("scripts/cli.mjs", ["gate"], {
        cwd: project({
          "package.json": JSON.stringify({ scripts }),
          "tsconfig.json": tsconfig({ strict }),
        }),
      });

    assert.equal(gate(true).status, 0);
    const refused = gate(false);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /quality gate: tsconfig\.json turns "strict" off/);
    assert.doesNotMatch(refused.stdout, /typecheck/);
  });
});
