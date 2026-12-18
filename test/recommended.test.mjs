import assert from "node:assert/strict";
import { relative, sep } from "node:path";
import { describe, test } from "node:test";
import { ESLint } from "eslint";
import { importX } from "eslint-plugin-import-x";
import tseslint from "typescript-eslint";
import { tempDir, write } from "./helpers.mjs";

// Loaded by its published name, so the package's exports map is tested too.
const { default: recommended } = await import("@dovindustries/standards/eslint/recommended");

const BRANCHY = [
  "export function pick(key) {",
  ..."abcdefghij".split("").map((key, i) => `  if (key === "${key}") return ${i};`),
  "  return -1;",
  "}",
].join("\n");

const PROJECT = {
  "tsconfig.json": '{ "compilerOptions": { "strict": true } }\n',
  "src/any.ts": "export const f = (x: any): number => x;\n",
  "src/branchy.js": `${BRANCHY}\n`,
  "src/cycle-a.ts": 'import { b } from "./cycle-b";\nexport const a = (): number => b() + 1;\n',
  "src/cycle-b.ts": 'import { a } from "./cycle-a";\nexport const b = (): number => a() - 1;\n',
  "src/silenced.ts": "// eslint-disable-next-line no-console\nexport const s = 1;\n",
  "src/clean.ts": "export const double = (n: number): number => n * 2;\n",
};

/**
 * The rules that fired in each file of a project linted with `config`.
 *
 * @param {import("eslint").Linter.Config[]} config
 */
async function rulesFired(config) {
  const cwd = tempDir();
  write(cwd, PROJECT);
  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: config });
  const results = await eslint.lintFiles(["src"]);
  return Object.fromEntries(
    results.map(({ filePath, messages }) => [
      relative(cwd, filePath).split(sep).join("/"),
      [...new Set(messages.map(({ ruleId }) => ruleId ?? "unused-directive"))].sort(),
    ]),
  );
}

const EXPECTED = {
  "src/any.ts": ["@typescript-eslint/no-explicit-any"],
  "src/branchy.js": ["complexity"],
  "src/clean.ts": [],
  "src/cycle-a.ts": ["import-x/no-cycle"],
  "src/cycle-b.ts": ["import-x/no-cycle"],
  "src/silenced.ts": ["dovindustries/explain-silenced-checks", "unused-directive"],
};

describe("the recommended rule set", () => {
  test("is the whole standard on its own: each rule fires, and clean code passes", async () => {
    assert.deepEqual(await rulesFired(recommended), EXPECTED);
  });

  test("loads alongside the plugins' own configs, which register the same plugins", async () => {
    const config = [
      ...tseslint.configs.recommended,
      importX.flatConfigs.recommended,
      importX.flatConfigs.typescript,
      ...recommended,
    ];
    assert.deepEqual(await rulesFired(config), EXPECTED);
  });
});
