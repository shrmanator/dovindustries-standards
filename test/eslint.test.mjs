import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ESLint, Linter } from "eslint";
import importPlugin from "eslint-plugin-import";
import importX from "eslint-plugin-import-x";
import tseslint from "typescript-eslint";
import {
  boundaries,
  importCycles,
  noSilencing,
  thresholds,
  typescriptRules,
} from "../eslint/index.mjs";
import { tempDir, write } from "./helpers.mjs";

const AUTH = {
  name: "auth",
  files: ["src/**/*.js"],
  allowIn: ["src/auth/**/*.js"],
  syntax: ["MemberExpression[object.property.name='auth']"],
  message: "auth belongs in src/auth/",
};
const AI = {
  name: "ai",
  files: ["src/**/*.js"],
  allowIn: ["src/ai/**/*.js"],
  imports: ["@google/genai", "stripe"],
  message: "AI calls belong in src/ai/",
};

function errors(code, filename, config) {
  return new Linter({ configType: "flat" })
    .verify(code, config, { filename })
    .map((problem) => problem.message);
}

describe("boundaries()", () => {
  const config = boundaries([AUTH, AI]);
  const authCall = "client.auth.getUser();";

  test("blocks a vendor call outside its boundary folder", () => {
    assert.deepEqual(errors(authCall, "src/pages/home.js", config), [
      "auth boundary: auth belongs in src/auth/",
    ]);
  });

  test("allows each boundary inside its own folder", () => {
    assert.deepEqual(errors(authCall, "src/auth/user.js", config), []);
    assert.deepEqual(errors('import "@google/genai";', "src/ai/client.js", config), []);
  });

  test("keeps other boundaries closed inside a boundary folder", () => {
    assert.deepEqual(errors('import "@google/genai";', "src/auth/user.js", config), [
      "ai boundary: AI calls belong in src/ai/",
    ]);
  });

  test("catches every way of loading a module, including subpaths", () => {
    for (const code of [
      'import { x } from "@google/genai";',
      'import x from "@google/genai/sub";',
      'export * from "@google/genai";',
      'export { x } from "@google/genai";',
      'await import("@google/genai");',
      'require("@google/genai");',
    ]) {
      assert.equal(errors(code, "src/pages/home.js", config).length, 1, code);
    }
  });

  test("does not block the app's own wrapper that shares the package name", () => {
    for (const code of [
      'import { charge } from "@/lib/stripe";',
      'import { charge } from "../lib/stripe/index.js";',
      'import { x } from "stripe-utils";',
    ]) {
      assert.deepEqual(errors(code, "src/pages/home.js", config), [], code);
    }
  });

  test("applies each boundary only to its own files", () => {
    const mail = { ...AI, name: "mail", files: ["scripts/**/*.js"], allowIn: ["scripts/mail/**"] };
    const scoped = boundaries([mail]);

    assert.deepEqual(errors('import "stripe";', "src/pages/home.js", scoped), []);
    assert.equal(errors('import "stripe";', "scripts/report.js", scoped).length, 1);
  });

  test("leaves the project's own restriction rules in force", () => {
    const own = {
      files: ["src/**/*.js"],
      rules: {
        "no-restricted-imports": ["error", "lodash"],
        "no-restricted-syntax": ["error", "DebuggerStatement"],
      },
    };
    const code = 'import "lodash";\ndebugger;';

    assert.equal(errors(code, "src/pages/home.js", [own, ...boundaries([AUTH])]).length, 2);
  });

  test("rejects a malformed boundary with a message naming it", () => {
    assert.throws(() => boundaries([]), /pass at least one boundary/);
    assert.throws(() => boundaries([{ ...AUTH, allowIn: [] }]), /boundary "auth": `allowIn`/);
    assert.throws(() => boundaries([{ ...AUTH, name: "Auth Calls" }]), /kebab-case/);
    assert.throws(
      () => boundaries([{ ...AUTH, syntax: undefined }]),
      /needs `imports` or `syntax`/,
    );
    assert.throws(() => boundaries([AUTH, AUTH]), /duplicate boundary name "auth"/);
  });
});

describe("thresholds", () => {
  const config = [{ files: ["**/*.js"], rules: thresholds }];
  const ruleIds = (code) =>
    new Linter({ configType: "flat" })
      .verify(code, config, { filename: "a.js" })
      .map((problem) => problem.ruleId);

  const branches = (count) =>
    `export function f(x) {\n${Array.from({ length: count }, (_, i) => `  if (x === ${i}) return ${i};`).join("\n")}\n}\n`;
  const bodyLines = (count) => `export function f() {\n${"  f();\n".repeat(count - 2)}}\n`;

  test("allows complexity 10 and blocks 11", () => {
    assert.ok(!ruleIds(branches(9)).includes("complexity"));
    assert.ok(ruleIds(branches(10)).includes("complexity"));
  });

  test("allows a 75-line function and blocks 76", () => {
    assert.ok(!ruleIds(bodyLines(75)).includes("max-lines-per-function"));
    assert.ok(ruleIds(bodyLines(76)).includes("max-lines-per-function"));
  });

  test("allows a 400-line file and blocks 401", () => {
    assert.ok(!ruleIds("f();\n".repeat(400)).includes("max-lines"));
    assert.ok(ruleIds("f();\n".repeat(401)).includes("max-lines"));
  });

  test("blocks console.log but allows console.error", () => {
    assert.deepEqual(ruleIds('console.log("x");'), ["no-console"]);
    assert.deepEqual(ruleIds('console.error("x");'), []);
  });
});

describe("noSilencing", () => {
  /** @type {import("eslint").Linter.Config[]} */
  const config = [{ ...noSilencing, rules: { ...noSilencing.rules, "no-console": "error" } }];
  const check = (code) => errors(code, "src/a.js", config);

  test("requires a reason on every disable comment", () => {
    assert.match(check("// eslint-disable-next-line no-console\nconsole.log(1);").join(), /reason/);
    assert.match(check("console.log(1); // eslint-disable-line no-console").join(), /reason/);
    assert.match(check("/* eslint-disable no-console */\nconsole.log(1);").join(), /reason/);
    assert.match(
      check("// eslint-disable-next-line no-console -- ok\nconsole.log(1);").join(),
      /reason/,
    );
    assert.deepEqual(
      check("// eslint-disable-next-line no-console -- CLI output is the product\nconsole.log(1);"),
      [],
    );
  });

  test("fails on a disable comment that no longer disables anything", () => {
    const code = "// eslint-disable-next-line no-console -- was needed once\nconst a = 1;";
    const problems = new Linter({ configType: "flat" }).verify(code, config, {
      filename: "src/a.js",
    });

    assert.deepEqual(
      problems.map((problem) => [problem.severity, problem.message.split(" (")[0]]),
      [[2, "Unused eslint-disable directive"]],
    );
  });

  test("bans type-check escapes that never expire, and needs a reason on the rest", () => {
    assert.match(check("// @ts-ignore\nconst a = 1;").join(), /@ts-expect-error/);
    assert.match(check("// @ts-nocheck").join(), /@ts-expect-error/);
    assert.match(check("// @ts-expect-error\nconst a = 1;").join(), /reason/);
    assert.deepEqual(check("// @ts-expect-error: the library's types are wrong\nconst a = 1;"), []);
  });

  test("bans focused tests and needs a reason above a skipped one", () => {
    assert.match(check("test.only('a', () => {});").join(), /skips every other test/);
    assert.match(check("describe.skip('a', () => {});").join(), /Say why/);
    assert.match(check("it.todo('a');").join(), /Say why/);
    assert.deepEqual(check("// Flaky until the clock is mocked\nit.skip('a', () => {});"), []);
    assert.deepEqual(check("other.skip('a'); test('a', () => {});"), []);
  });
});

describe("typescriptRules", () => {
  /** @type {import("eslint").Linter.Config[]} */
  const config = [
    {
      files: ["**/*.ts"],
      languageOptions: { parser: tseslint.parser },
      plugins: { "@typescript-eslint": tseslint.plugin },
      rules: typescriptRules,
    },
  ];
  const check = (code) =>
    new Linter({ configType: "flat" })
      .verify(code, config, { filename: "src/a.ts" })
      .map((problem) => problem.ruleId);

  test("bans any", () => {
    assert.deepEqual(check("export const a: any = 1;"), ["@typescript-eslint/no-explicit-any"]);
  });

  test("bans unused code, once, unless its name starts with _", () => {
    assert.deepEqual(check("const a = 1;\nexport {};"), ["@typescript-eslint/no-unused-vars"]);
    assert.deepEqual(check("export function f(_unused: number) { const _b = 1; }"), []);
    // Taking `a` out to keep the rest is deliberate, not dead code.
    assert.deepEqual(check("const { a, ...rest } = { a: 1, b: 2 };\nexport { rest };"), []);
  });
});

describe("importCycles()", () => {
  /** How each import plugin is registered and told to resolve paths. */
  const PLUGINS = {
    "import-x": {
      plugin: importX,
      settings: { "import-x/resolver-next": [importX.createNodeResolver()] },
    },
    import: {
      plugin: importPlugin,
      settings: { "import/resolver": { node: { extensions: [".ts", ".js"] } } },
    },
  };

  /** Lints `files` as a TypeScript project and returns each problem's rule. */
  async function lint(files, name = "import-x") {
    const cwd = tempDir();
    write(cwd, files);
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [
        {
          files: ["**/*.ts"],
          languageOptions: { parser: tseslint.parser },
          plugins: { [name]: PLUGINS[name].plugin },
          settings: PLUGINS[name].settings,
        },
        { files: ["**/*.ts"], ...importCycles(name) },
      ],
    });
    const results = await eslint.lintFiles(["**/*.ts"]);
    return results.flatMap((result) => result.messages.map((message) => message.ruleId));
  }

  test("fails on files that import each other", async () => {
    const files = {
      "src/a.ts": 'import { b } from "./b.ts";\nexport const a = () => b;\n',
      "src/b.ts": 'import { a } from "./a.ts";\nexport const b = () => a;\n',
    };
    assert.deepEqual(await lint(files), ["import-x/no-cycle", "import-x/no-cycle"]);
  });

  test("passes imports that go one way", async () => {
    const files = {
      "src/a.ts": 'import { b } from "./b.ts";\nexport const a = () => b;\n',
      "src/b.ts": "export const b = 1;\n",
    };
    assert.deepEqual(await lint(files), []);
  });

  test("works with eslint-plugin-import too", async () => {
    const files = {
      "src/a.ts": 'import { b } from "./b";\nexport const a = () => b;\n',
      "src/b.ts": 'import { a } from "./a";\nexport const b = () => a;\n',
    };
    assert.deepEqual(await lint(files, "import"), ["import/no-cycle", "import/no-cycle"]);
  });

  test("rejects a missing plugin name", () => {
    assert.throws(() => importCycles(""), /plugin's name/);
  });
});
