import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { gateCommands, howToStart, python } from "../scripts/run-gate.mjs";
import { GATE_FILES, runScript, tempDir, tempProject, write } from "./helpers.mjs";

const CLI = "scripts/cli.mjs";

/** A project whose npm scripts append their name to a log, failing where told. */
function npmProject(failing = [], extra = {}) {
  const dir = tempDir();
  const script = (name) =>
    `node -e "require('fs').appendFileSync('log', '${name} ' + process.argv.slice(1).join(' ') + '\\n'); process.exit(${failing.includes(name) ? 1 : 0})"`;
  const names = ["format:check", "format:changed", "typecheck", "lint", "lint:changed", "test"];
  const scripts = Object.fromEntries(names.map((name) => [name, script(name)]));
  write(dir, { "package.json": JSON.stringify({ scripts }), "tsconfig.json": "{}", ...extra });
  return dir;
}

const log = (dir) => (existsSync(join(dir, "log")) ? readFileSync(join(dir, "log"), "utf8") : "");
const gate = (dir, args = []) => runScript(CLI, ["gate", ...args], { cwd: dir });

describe("gate", () => {
  test("runs format check, type check, lint and tests, in that order", () => {
    const dir = npmProject();
    const result = gate(dir);

    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      log(dir)
        .trim()
        .split("\n")
        .map((line) => line.trim()),
      ["format:check", "typecheck", "lint", "test"],
    );
  });

  test("runs every check after one fails, then names the failures", () => {
    const dir = npmProject(["format:check", "lint"]);
    const result = gate(dir);

    assert.equal(result.status, 1);
    assert.equal(log(dir).trim().split("\n").length, 4);
    assert.match(result.stderr, /failed:\n {2}npm run format:check\n {2}npm run lint\n$/);
  });

  test("runs the format and lint scripts it is given, with their arguments", () => {
    const dir = npmProject();
    gate(dir, ["--lint", "lint:changed origin/master", "--format", "format:changed main"]);

    assert.match(log(dir), /^format:changed main$/m);
    assert.doesNotMatch(log(dir), /^format:check $/m);

    assert.match(log(dir), /^lint:changed origin\/master$/m);
    assert.doesNotMatch(log(dir), /^lint $/m);
  });

  test("refuses an argument that isn't a plain word, before running anything", () => {
    const dir = npmProject();
    const result = gate(dir, ["--lint", "lint:changed main&calc"]);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /not a plain word: main&calc/);
    assert.equal(log(dir), "");
  });

  test("refuses to run a gate that is missing a check", () => {
    const dir = tempDir();
    write(dir, { "package.json": JSON.stringify({ scripts: { lint: "x" } }) });
    const result = gate(dir);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /no "format:check" script/);
    assert.equal(log(dir), "");
  });

  test("fails where there is no project", () => {
    assert.match(gate(tempDir()).stderr, /no package\.json or Python project/);
  });

  test("rejects arguments it does not know", () => {
    const bad = [
      ["--lint"],
      ["--lint", " "],
      ["lint"],
      ["--lint", "a", "b"],
      ["--lint", "a", "--lint", "b"],
      ["--test", "a"],
    ];
    for (const args of bad) {
      const result = gate(npmProject(), args);
      assert.equal(result.status, 1, args.join(" "));
      assert.match(result.stderr, /expected --format/);
    }
  });
});

describe("gateCommands()", () => {
  const project = (files) => {
    const dir = tempDir();
    write(dir, files);
    return dir;
  };
  const npm = { "package.json": GATE_FILES["package.json"] };

  test("uses the package manager the lockfile belongs to", () => {
    assert.equal(gateCommands(project(npm))[0][0], "npm");
    assert.equal(gateCommands(project({ ...npm, "pnpm-lock.yaml": "" }))[0][0], "pnpm");
    assert.equal(gateCommands(project({ ...npm, "yarn.lock": "" }))[0][0], "yarn");
  });

  test("runs only the Python checks where package.json only installs the standards", () => {
    const dir = project({
      "pyproject.toml": "",
      "package.json": JSON.stringify({
        devDependencies: { "@dovindustries/standards": "github:x/y#v1.0.0" },
      }),
    });

    assert.deepEqual(
      gateCommands(dir).map((command) => command[2]),
      ["ruff", "ruff", "mypy", "pytest"],
    );
  });

  test("runs typecheck only where there is a tsconfig.json", () => {
    const scripts = (dir) => gateCommands(dir).map((command) => command[2]);
    assert.deepEqual(scripts(project(npm)), ["format:check", "lint", "test"]);
    assert.deepEqual(scripts(project({ ...npm, "tsconfig.json": "{}" })), [
      "format:check",
      "typecheck",
      "lint",
      "test",
    ]);
  });

  test("passes lint arguments the way each package manager expects", () => {
    const lint = (files) => gateCommands(project(files), { lint: ["lint:changed", "base"] })[1];
    assert.deepEqual(lint(npm), ["npm", "run", "lint:changed", "--", "base"]);
    assert.deepEqual(lint({ ...npm, "pnpm-lock.yaml": "" }), [
      "pnpm",
      "run",
      "lint:changed",
      "base",
    ]);
  });

  test("runs Ruff, the configured type checker and pytest for Python", () => {
    const python = (files) =>
      gateCommands(project(files)).map((command) => command.slice(2).join(" "));
    const mypy = { "pyproject.toml": GATE_FILES["pyproject.toml"] };
    const expected = (types) => ["ruff check .", "ruff format --check .", types, "pytest"];

    assert.deepEqual(python(mypy), expected("mypy ."));
    assert.deepEqual(python({ ...mypy, "pyrightconfig.json": "{}" }), expected("pyright"));
  });
});

describe("running the tests once", () => {
  const runsPytest = (commands) => commands.filter((command) => command.includes("pytest"));

  test("skips the Python half's pytest when the npm test script already runs it", () => {
    const dir = tempDir();
    write(dir, {
      "package.json": JSON.stringify({
        scripts: { "format:check": "x", lint: "x", test: "python -m pytest -q" },
      }),
      "pyproject.toml": GATE_FILES["pyproject.toml"],
    });

    const commands = gateCommands(dir);
    assert.deepEqual(runsPytest(commands), [], "no second pytest run");
    assert.ok(commands.some((command) => command.join(" ") === "npm run test"));
  });

  test("keeps pytest when the npm test script runs something else", () => {
    const dir = tempDir();
    write(dir, GATE_FILES);

    assert.deepEqual(runsPytest(gateCommands(dir)), [["python3", "-m", "pytest"]]);
  });
});

describe("starting a command", () => {
  test("on Windows, starts a package manager through its shell, as one string", () => {
    // npm, pnpm and yarn are .cmd scripts there, which only cmd.exe can start.
    for (const manager of ["npm", "pnpm", "yarn"]) {
      assert.deepEqual(howToStart([manager, "run", "lint:changed", "main"], "win32"), {
        file: `${manager} run lint:changed main`,
        args: [],
        shell: true,
      });
    }
  });

  test("starts everything else directly, with no shell", () => {
    assert.deepEqual(howToStart(["npm", "run", "lint"], "linux"), {
      file: "npm",
      args: ["run", "lint"],
      shell: false,
    });
    assert.deepEqual(howToStart(["python3", "-m", "pytest"], "win32"), {
      file: "python3",
      args: ["-m", "pytest"],
      shell: false,
    });
  });
});

describe("which Python runs the checks", () => {
  test("the active virtual environment's, so its pinned tools run", () => {
    assert.equal(
      python({ VIRTUAL_ENV: "/work/.venv" }, "linux"),
      join("/work/.venv", "bin/python"),
    );
    assert.equal(
      python({ VIRTUAL_ENV: "C:\\work\\.venv" }, "win32"),
      join("C:\\work\\.venv", "Scripts/python.exe"),
    );
  });

  test("python3 when none is active", () => {
    assert.equal(python({}, "win32"), "python3");
  });

  test("a virtual environment in a folder with spaces still runs the gate", () => {
    const venv = join(tempDir(), "my venv");
    const dir = tempProject("pyproject.toml");

    const result = runScript("scripts/cli.mjs", ["gate"], { cwd: dir, env: { VIRTUAL_ENV: venv } });

    // It ran that Python, which isn't there, rather than refusing its path.
    assert.doesNotMatch(result.stderr, /not a plain word/);
    assert.ok(
      result.stderr.includes(`could not run ${python({ VIRTUAL_ENV: venv })}`),
      result.stderr,
    );
  });
});
