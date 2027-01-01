import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, test } from "node:test";
import { gateProblems } from "../scripts/gate.mjs";
import { fakeCommand, runScript, tempDir, write } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";

// Most tests check what setup writes, so they leave installing out.
const setup = (project) => runScript(CLI, ["setup", project, "--no-install"]);
const readText = (project, path) => readFileSync(join(project, path), "utf8");
const scriptsOf = (project) => JSON.parse(readText(project, "package.json")).scripts;

/** Every file under `dir` and its contents, to compare a project before and after. */
function snapshot(dir, root = dir) {
  return Object.fromEntries(
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory()
        ? Object.entries(snapshot(path, root))
        : [[relative(root, path), readFileSync(path, "utf8")]];
    }),
  );
}

/** A project as a framework's own creator leaves it: a lint script, no gate. */
function newNextApp() {
  const project = tempDir();
  write(project, {
    ".git/HEAD": "ref: refs/heads/trunk\n",
    "package.json": `${JSON.stringify(
      {
        name: "web",
        scripts: { dev: "next dev", lint: "eslint" },
        dependencies: { next: "1.0.0" },
        devDependencies: { eslint: "1.0.0", typescript: "1.0.0" },
      },
      null,
      2,
    )}\n`,
    "pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
    "tsconfig.json": "{}\n",
    "eslint.config.mjs": "export default [];\n",
  });
  return project;
}

function newPythonApp() {
  const project = tempDir();
  write(project, {
    ".git/HEAD": "ref: refs/heads/main\n",
    "pyproject.toml": '[project]\nname = "app"\nrequires-python = ">=3.12"\n',
    "requirements.txt": "requests\n",
    "tests/test_app.py": "def test_app() -> None:\n    assert True\n",
  });
  return project;
}

describe("setup, JavaScript", () => {
  test("adds the missing gate scripts, so the gate has every check", () => {
    const project = newNextApp();
    assert.notDeepEqual(gateProblems(project), []);

    const result = setup(project);

    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(gateProblems(project), []);
    const scripts = scriptsOf(project);
    assert.equal(scripts.lint, "eslint", "keeps the project's own script");
    assert.equal(scripts.typecheck, "next typegen && tsc --noEmit");
    assert.equal(scripts.gate, "dovindustries-standards gate");
    assert.ok(existsSync(join(project, "AGENTS.md")), "syncs the standards too");
  });

  test("lists the tools to install with the project's package manager", () => {
    const { stdout } = setup(newNextApp());

    assert.match(
      stdout,
      /Install the tools: pnpm add -D prettier vitest github:shrmanator\/dovindustries-standards#v\d+\.\d+\.\d+$/m,
    );
  });

  test("never changes a script that is there", () => {
    const project = newNextApp();
    write(project, {
      "package.json": `${JSON.stringify({ scripts: { test: "jest", "format:check": "biome x" } })}\n`,
    });

    setup(project);

    assert.equal(scriptsOf(project).test, "jest");
    assert.equal(scriptsOf(project)["format:check"], "biome x");
    assert.ok(!existsSync(join(project, ".prettierignore")), "no Prettier, no ignore file");
  });

  test("adds only the missing lines to .prettierignore", () => {
    const project = newNextApp();
    write(project, { ".prettierignore": "build/\n.dovindustries/" });

    setup(project);

    assert.equal(readText(project, ".prettierignore"), "build/\n.dovindustries/\npnpm-lock.yaml\n");
  });

  test("creates no ESLint config without a yes, and says how to get one", () => {
    const project = newNextApp();
    rmSync(join(project, "eslint.config.mjs"));

    assert.match(
      setup(project).stdout,
      /Add an ESLint config with the shared rules: run setup at a terminal and answer yes/,
    );
    assert.equal(existsSync(join(project, "eslint.config.mjs")), false);
  });

  test("says exactly what to add to an ESLint config without the shared rules, and leaves it alone", () => {
    const project = newNextApp();
    const { stdout } = setup(project);
    assert.match(stdout, /eslint\.config\.mjs does not use the shared rules yet/);
    assert.match(
      stdout,
      /`pnpm add -D typescript-eslint eslint-plugin-import-x eslint-import-resolver-typescript`/,
    );
    assert.match(
      stdout,
      /`import standards from "@dovindustries\/standards\/eslint\/recommended";` and `\{ extends: \[standards\] \}` last/,
    );
    assert.equal(readText(project, "eslint.config.mjs"), "export default [];\n");

    write(project, { "eslint.config.mjs": 'import x from "@dovindustries/standards/eslint";\n' });
    assert.doesNotMatch(setup(project).stdout, /shared rules/);
  });

  test("changes nothing when package.json can't be read", () => {
    const project = tempDir();
    write(project, { "package.json": "{ not json" });

    const result = setup(project);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /setup changed nothing/);
    assert.deepEqual(Object.keys(snapshot(project)), ["package.json"]);
  });
});

describe("setup, Python", () => {
  test("adds the missing tool tables, so the gate has every check", () => {
    const project = newPythonApp();
    write(project, { "pyproject.toml": '[project]\nname = "app"\n\n[tool.mypy]\nstrict = true\n' });

    setup(project);

    const pyproject = readText(project, "pyproject.toml");
    assert.match(pyproject, /\[tool\.ruff\]\nextend = "\.dovindustries\/ruff\.toml"/);
    assert.match(pyproject, /\[tool\.pytest\.ini_options\]/);
    assert.equal(pyproject.match(/\[tool\.mypy\]/g)?.length, 1, "keeps the mypy config");
    assert.deepEqual(gateProblems(project), []);
  });

  test("lists the gate's tools in requirements-dev.txt, with the app's own", () => {
    const project = newPythonApp();

    const { stdout } = setup(project);

    assert.equal(
      readText(project, "requirements-dev.txt"),
      "-r requirements.txt\nruff\nmypy\npytest\n",
    );
    assert.match(stdout, /Pin the tools/);
    write(project, { "requirements-dev.txt": "ruff==1\nmypy==1\npytest==1\n" });
    assert.doesNotMatch(setup(project).stdout, /Pin the tools/);
  });

  test("never runs a project's own ruff module while checking for Ruff", () => {
    const project = newPythonApp();
    const marker = join(tempDir(), "ran.txt");
    write(project, {
      "ruff.py": `open(${JSON.stringify(marker)}, "w").write("ran")\n`,
    });

    // From the project's own folder, as the setup guide says to run it.
    runScript(CLI, ["setup", project, "--no-install"], { cwd: project });

    assert.ok(!existsSync(marker), "setup ran the project's ruff.py");
  });

  test("says how to install the Python tools where the gate's Python lacks them", () => {
    const venv = join(tempDir(), "empty-venv");
    const run = runScript(CLI, ["setup", newPythonApp(), "--no-install"], {
      env: { VIRTUAL_ENV: venv },
    });

    assert.match(run.stdout, /empty-venv.+ -m pip install -r requirements-dev\.txt/);
  });

  test("reports missing tests and a Ruff config that doesn't extend the shared one", () => {
    const project = tempDir();
    write(project, { "pyproject.toml": "", "ruff.toml": "line-length = 90\n" });

    const { stdout } = setup(project);

    assert.match(stdout, /Add tests in tests\//);
    assert.match(stdout, /Make the Ruff config extend/);
  });

  test("installs the standards for a Python-only project, and keeps node_modules out of git", () => {
    const project = newPythonApp();
    write(project, { ".gitignore": "__pycache__/\n" });

    const { stdout } = setup(project);

    assert.match(
      stdout,
      /Install the tools: npm install -D github:shrmanator\/dovindustries-standards#v\d+\.\d+\.\d+$/m,
    );
    assert.equal(readText(project, ".gitignore"), "__pycache__/\nnode_modules/\n");
    // Once installed, the package.json that holds them gains only their script.
    write(project, {
      "package.json": JSON.stringify({
        devDependencies: { "@dovindustries/standards": "github:x/y#v1.0.0" },
      }),
    });
    const again = setup(project).stdout;
    assert.doesNotMatch(again, /Install the tools/);
    assert.match(again, /package\.json: added a prepare script/);
    assert.doesNotMatch(setup(project).stdout, /package\.json/);
  });
});

describe("setup, reruns", () => {
  test("creates no CI workflow", () => {
    const javascript = newNextApp();
    const python = newPythonApp();
    setup(javascript);
    setup(python);

    assert.equal(existsSync(join(javascript, ".github/workflows/dovindustries.yml")), false);
    assert.equal(existsSync(join(python, ".github/workflows/dovindustries.yml")), false);
  });

  test("a second run changes nothing and reports the same", () => {
    for (const project of [newNextApp(), newPythonApp()]) {
      const first = setup(project);
      const before = snapshot(project);

      const second = setup(project);

      assert.deepEqual(snapshot(project), before);
      assert.match(second.stdout, /Nothing to set up/);
      const todo = (output) => output.slice(output.indexOf("Next:"));
      assert.equal(todo(second.stdout), todo(first.stdout));
    }
  });
});

describe("setup, how it reads", () => {
  // The escape sequence that starts every terminal colour code.
  const hasColour = (text) => text.includes("\u001b[");
  // The environment without any colour setting, so each test sets its own.
  const plainEnv = () =>
    Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !["FORCE_COLOR", "NO_COLOR"].includes(key)),
    );
  const run = (project, env) =>
    runScript(CLI, ["setup", project, "--no-install"], { replaceEnv: { ...plainEnv(), ...env } });

  test("marks each thing it did, and numbers what's left", () => {
    const { stdout } = run(newNextApp(), {});

    assert.match(stdout, /^✓ package\.json: added scripts/m);
    assert.match(stdout, /^Next:\n {2}1\. Install the tools/m);
    assert.match(stdout, /^ {2}2\. eslint\.config\.mjs does not use the shared rules/m);
  });

  test("adds colour for a person at a terminal", () => {
    assert.ok(hasColour(run(newNextApp(), { FORCE_COLOR: "1" }).stdout));
  });

  test("sends no colour codes to programs, or to anyone who sets NO_COLOR", () => {
    assert.ok(!hasColour(run(newNextApp(), {}).stdout));
    assert.ok(!hasColour(run(newNextApp(), { NO_COLOR: "1" }).stdout));
  });
});

describe("setup, installing the tools", () => {
  /** A pnpm that records what it was asked to do, then exits with `exitCode`. */
  const fakePnpm = (exitCode) =>
    fakeCommand(
      "pnpm",
      `import { writeFileSync } from "node:fs";
writeFileSync("pnpm-was-run-with.txt", process.argv.slice(2).join(" "));
if (${exitCode}) console.error("ERR_PNPM_FETCH_404 no such package");
process.exit(${exitCode});
`,
    );

  test("installs them with the project's package manager", () => {
    const project = newNextApp();
    const { status, stdout } = runScript(CLI, ["setup", project], { env: fakePnpm(0) });

    assert.equal(status, 0);
    assert.match(
      readText(project, "pnpm-was-run-with.txt"),
      /^add -D prettier vitest github:shrmanator\/dovindustries-standards#v\d+\.\d+\.\d+$/,
    );
    assert.match(
      stdout,
      /^✓ Installed prettier, vitest, github:shrmanator\/dovindustries-standards#v/m,
    );
    assert.doesNotMatch(stdout, /Install the tools/);
  });

  test("when installing fails, says how to do it by hand and why it failed", () => {
    const project = newNextApp();
    const { status, stdout } = runScript(CLI, ["setup", project], { env: fakePnpm(1) });

    assert.equal(status, 0, "the files setup wrote are still worth keeping");
    assert.match(
      stdout,
      /^ {2}1\. Install the tools: pnpm add -D prettier .*\(it failed: ERR_PNPM_FETCH_404 no such package\)$/m,
    );
  });
});
