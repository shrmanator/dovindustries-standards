import assert from "node:assert/strict";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { hasRuff, REPO_ROOT, runScript, tempDir } from "./helpers.mjs";

const HOOK = "hooks/lint-on-write.mjs";

/**
 * Simulates Claude Code calling the hook after writing `file`.
 *
 * @param {string} project
 * @param {string} file
 * @param {string} [contents]
 * @param {{ env?: NodeJS.ProcessEnv, cwd?: string }} [options]
 */
function afterWrite(project, file, contents, { env, cwd } = {}) {
  if (contents !== undefined) writeFileSync(join(project, file), contents);
  return runScript(HOOK, [], {
    input: JSON.stringify({ tool_input: { file_path: file } }),
    env: { CLAUDE_PROJECT_DIR: project, ...env },
    cwd,
  });
}

/** A project whose "ESLint" records each call and exits with `status`. */
function fakeEslintProject({ status = 0, output = "" } = {}) {
  const project = tempDir();
  const bin = join(project, "node_modules/eslint/bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(
    join(bin, "eslint.js"),
    `require("fs").appendFileSync(${JSON.stringify(join(project, "calls.log"))}, process.argv[2] + "\\n");\n` +
      `process.stdout.write(${JSON.stringify(output)});\nprocess.exit(${status});\n`,
  );
  writeFileSync(join(bin, "package.json"), '{"type":"commonjs"}');
  return project;
}

const eslintCalls = (project) =>
  existsSync(join(project, "calls.log"))
    ? readFileSync(join(project, "calls.log"), "utf8").trim().split("\n")
    : [];

/** A project with real ESLint and the shared thresholds, in `project` or a new folder. */
function realEslintProject(project = tempDir()) {
  symlinkSync(join(REPO_ROOT, "node_modules"), join(project, "node_modules"), "junction");
  const helper = pathToFileURL(join(REPO_ROOT, "eslint/index.mjs")).href;
  writeFileSync(
    join(project, "eslint.config.mjs"),
    `import { thresholds } from ${JSON.stringify(helper)};\n` +
      `export default [{ files: ["**/*.js"], rules: thresholds }];\n`,
  );
  return project;
}

function ruffProject() {
  const project = tempDir();
  copyFileSync(join(REPO_ROOT, "ruff/ruff.toml"), join(project, "ruff.toml"));
  return project;
}

const pythonLines = (count) =>
  `${Array.from({ length: count }, (_, i) => `x${i} = ${i}`).join("\n")}\n`;

describe("lint-on-write hook: TypeScript and JavaScript", () => {
  test("sends every JS and TS file type to ESLint, and nothing else", () => {
    const project = fakeEslintProject();
    const scripts = ["a.js", "a.jsx", "a.cjs", "a.mjs", "a.ts", "a.tsx", "a.cts", "a.mts"];

    for (const file of [...scripts, "notes.md", "data.json"]) afterWrite(project, file, "");

    assert.deepEqual(
      eslintCalls(project).map((path) => path.split(/[/\\]/).pop()),
      scripts,
    );
  });

  test("feeds problems back to the agent with exit code 2", () => {
    const project = fakeEslintProject({ status: 1, output: "1:1 error no-console" });

    const result = afterWrite(project, "a.ts", "");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /Lint problems in a\.ts:\n\n1:1 error no-console/);
  });

  test("stays silent when ESLint passes or cannot run (config error)", () => {
    assert.equal(afterWrite(fakeEslintProject({ status: 0 }), "a.ts", "").status, 0);
    assert.equal(afterWrite(fakeEslintProject({ status: 2 }), "a.ts", "").stderr, "");
  });

  test("reports a linter that fails without output instead of passing", () => {
    const result = afterWrite(fakeEslintProject({ status: 1 }), "a.ts", "");

    assert.equal(result.status, 2);
    assert.match(result.stderr, /stopped \(1\)/);
  });

  test("says how to fix each rule that fired, not only what broke", () => {
    const result = afterWrite(realEslintProject(), "bad.js", 'console.log("x");\n');

    assert.match(result.stderr, /How to fix:\n- no-console: Remove the debug output/);
  });

  test("lints with real ESLint and never edits the file", () => {
    const project = realEslintProject();
    const code = 'console.log("x") ;\n';

    const result = afterWrite(project, "bad.js", code);

    assert.equal(result.status, 2);
    assert.match(result.stderr, /no-console/);
    assert.equal(readFileSync(join(project, "bad.js"), "utf8"), code);
  });

  test("skips a project without ESLint installed", () => {
    assert.equal(afterWrite(tempDir(), "a.js", 'console.log("x");\n').status, 0);
  });
});

describe("lint-on-write hook: an app in a subfolder", () => {
  test("lints with the app's own ESLint, run from the app's folder", () => {
    const project = tempDir();
    const app = join(project, "frontend");
    mkdirSync(app);
    realEslintProject(app);

    const result = afterWrite(project, "frontend/bad.js", 'console.log("x");\n');

    assert.equal(result.status, 2);
    assert.match(result.stderr, /Lint problems in frontend[/\\]bad\.js/);
    assert.match(result.stderr, /no-console/);
  });

  test("prefers the nearest ESLint over the project root's", () => {
    const project = fakeEslintProject();
    const app = fakeEslintProject();
    symlinkSync(app, join(project, "frontend"), "junction");

    afterWrite(project, "frontend/a.ts", "");

    assert.equal(eslintCalls(app).length, 1);
    assert.deepEqual(eslintCalls(project), []);
  });

  test("applies the Python limits where a subfolder has the Ruff config", () => {
    const project = tempDir();
    mkdirSync(join(project, "service"));
    copyFileSync(join(REPO_ROOT, "ruff/ruff.toml"), join(project, "service/ruff.toml"));

    const result = afterWrite(project, "service/long.py", pythonLines(401));

    assert.equal(result.status, 2);
    assert.match(result.stderr, /401 lines of code/);
    assert.equal(afterWrite(project, "long.py", pythonLines(401)).status, 0);
  });
});

describe("lint-on-write hook: paths and input", () => {
  test("resolves a relative path against the project root", () => {
    const project = fakeEslintProject();
    mkdirSync(join(project, "src"));

    afterWrite(project, "src/a.ts", "");

    assert.equal(eslintCalls(project)[0], join(project, "src/a.ts"));
  });

  test("uses the current folder when CLAUDE_PROJECT_DIR is not set", () => {
    const project = fakeEslintProject({ status: 1, output: "problem" });
    writeFileSync(join(project, "a.ts"), "");
    const env = { ...process.env };
    delete env.CLAUDE_PROJECT_DIR;

    const result = runScript(HOOK, [], {
      input: JSON.stringify({ tool_input: { file_path: "a.ts" } }),
      cwd: project,
      replaceEnv: env,
    });

    assert.equal(result.status, 2);
  });

  test("ignores files outside the project", () => {
    const project = fakeEslintProject({ status: 1, output: "problem" });
    const outside = join(tempDir(), "elsewhere.ts");
    writeFileSync(outside, "");

    assert.equal(afterWrite(project, outside).status, 0);
    assert.deepEqual(eslintCalls(project), []);
  });

  test("ignores input it cannot parse", () => {
    assert.equal(runScript(HOOK, [], { input: "not json" }).status, 0);
  });

  test("takes the file path as an argument, for tools that don't send JSON", () => {
    const project = fakeEslintProject({ status: 1, output: "bad.js: 1 problem" });
    writeFileSync(join(project, "bad.js"), "x\n");

    const result = runScript(HOOK, ["bad.js"], {
      cwd: project,
      replaceEnv: { PATH: process.env.PATH },
    });

    assert.equal(result.status, 2);
    assert.match(result.stderr, /Lint problems in bad\.js:\n\nbad\.js: 1 problem/);
  });
});

describe("lint-on-write hook: Python", () => {
  test("skips projects without a Ruff config", () => {
    const result = afterWrite(tempDir(), "a.py", `print("x")\n${pythonLines(500)}`);

    assert.equal(result.status, 0);
  });

  test("flags a file over 400 lines of code and accepts exactly 400", () => {
    const project = ruffProject();

    const over = afterWrite(project, "long.py", pythonLines(401));

    assert.equal(over.status, 2);
    assert.match(over.stderr, /401 lines of code; the limit is 400/);
    assert.equal(afterWrite(project, "full.py", pythonLines(400)).status, 0);
  });

  test("leaves blank lines and comments out of the count", () => {
    const padded = pythonLines(400) + "\n# a comment\n".repeat(50);

    assert.equal(afterWrite(ruffProject(), "padded.py", padded).status, 0);
  });

  test(
    "asks for type hints as a file is written, but not in tests",
    { skip: !hasRuff && "no Ruff" },
    () => {
      const project = ruffProject();
      const untyped = "def double(x):\n    return x * 2\n";

      const result = afterWrite(project, "app.py", untyped);

      assert.equal(result.status, 2);
      assert.match(result.stderr, /ANN001/);
      assert.match(result.stderr, /How to fix:\n- ANN001: /);
      assert.equal(afterWrite(project, "test_app.py", untyped).status, 0);
    },
  );

  test("reports Ruff problems and never edits the file", { skip: !hasRuff && "no Ruff" }, () => {
    const project = ruffProject();
    const code = 'import json\nprint("x")\n';

    const result = afterWrite(project, "bad.py", code);

    assert.equal(result.status, 2);
    assert.match(result.stderr, /T201/);
    assert.match(result.stderr, /F401/);
    assert.equal(readFileSync(join(project, "bad.py"), "utf8"), code);
  });
});
