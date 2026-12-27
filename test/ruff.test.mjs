import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { codeBlocks, hasRuff, REPO_ROOT, runScript, tempProject } from "./helpers.mjs";

const skip = !hasRuff && "no Ruff";

/** A Python project set up exactly as the setup guide says: synced, then extended. */
function pythonProject() {
  const project = tempProject("pyproject.toml");
  runScript("scripts/cli.mjs", [project]);
  const guide = readFileSync(join(REPO_ROOT, "docs/setup.md"), "utf8");
  writeFileSync(join(project, "ruff.toml"), codeBlocks(guide, "toml")[0]);
  return project;
}

function ruffCodes(project, file, source) {
  const path = join(project, file);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, source);
  const result = spawnSync("ruff", ["check", "--output-format", "json", "--no-cache", file], {
    cwd: project,
    encoding: "utf8",
  });
  assert.ok(result.stdout, result.stderr);
  return JSON.parse(result.stdout).map((problem) => problem.code);
}

test("passes clean code", { skip }, () => {
  assert.deepEqual(ruffCodes(pythonProject(), "ok.py", "def add(a, b):\n    return a + b\n"), []);
});

test("leaves line length to the formatter", { skip }, () => {
  const source = `MESSAGE = "${"long text ".repeat(15)}"\n`;
  assert.deepEqual(ruffCodes(pythonProject(), "long.py", source), []);
});

test("enforces the shared limits", { skip }, () => {
  const ifs = Array.from({ length: 11 }, (_, i) => `    if x == ${i}:\n        return ${i}`);
  const statements = Array.from({ length: 51 }, (_, i) => `    y${i} = ${i}`);
  const source = [
    "import os",
    `def pick(x):\n${ifs.join("\n")}\n    return -1`,
    `def long():\n${statements.join("\n")}`,
    "# old = pick(2)",
    "print(pick(1))",
  ].join("\n\n\n");

  const codes = ruffCodes(pythonProject(), "bad.py", `${source}\n`);

  for (const code of ["F401", "C901", "PLR0915", "ERA001", "T201"]) {
    assert.ok(codes.includes(code), code);
  }
});

test("catches likely bugs and swallowed errors", { skip }, () => {
  const source = [
    "def add(item, items=[]):",
    "    items.append(item)",
    "    return items",
    "",
    "",
    "def load(read):",
    "    try:",
    "        return read()",
    "    except Exception:",
    "        pass",
    "",
    "",
    "def save(write):",
    "    try:",
    "        write()",
    "    except Exception:",
    "        return False",
    "    return True",
  ].join("\n");

  const codes = ruffCodes(pythonProject(), "bugs.py", `${source}\n`);

  for (const code of ["B006", "S110", "BLE001"]) assert.ok(codes.includes(code), code);
});

test("needs every ignore comment to name what it ignores, and to still be needed", { skip }, () => {
  const source = "import os  # noqa\nx: int = 'a'  # type: ignore\ny = 2  # noqa: F401\n";

  assert.deepEqual(ruffCodes(pythonProject(), "quiet.py", source).sort(), [
    "PGH003",
    "PGH004",
    "RUF100",
  ]);
});

test("enforces a boundary outside its folder only", { skip }, () => {
  const project = pythonProject();
  const code = "import example_db\n\nexample_db.connect()\n";

  assert.deepEqual(ruffCodes(project, "app/pages/home.py", code), ["TID251"]);
  assert.deepEqual(ruffCodes(project, "app/db/client.py", code), []);
});

test(
  "a noqa for a missing type hint counts as used, though another check needs it",
  { skip },
  () => {
    const source =
      "def load(path):  # noqa: ANN001, ANN201  the vendor passes anything\n    return path\n";
    assert.deepEqual(ruffCodes(pythonProject(), "vendor.py", source), []);
  },
);
