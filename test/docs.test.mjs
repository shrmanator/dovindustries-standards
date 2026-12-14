import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { Linter } from "eslint";
import importX from "eslint-plugin-import-x";
import tseslint from "typescript-eslint";
import { codeBlocks, REPO_ROOT, tempDir } from "./helpers.mjs";

const read = (path) => readFileSync(join(REPO_ROOT, path), "utf8");
const README = read("README.md");
const SETUP = read("docs/setup.md");
// Everything that tells a project which version to pin.
const PINNING_DOCS = README + SETUP;
const SKILL = read("standards/checklists/dovindustries-boundaries-guide.md");
const { version } = JSON.parse(read("package.json"));

const eslintExample = (markdown) =>
  codeBlocks(markdown, "js").find((block) => block.includes("boundaries("));

describe("setup guide and skill examples", () => {
  test("the setup guide and the skill show the same examples", () => {
    assert.equal(eslintExample(SETUP), eslintExample(SKILL));
    assert.deepEqual(codeBlocks(SETUP, "toml"), codeBlocks(SKILL, "toml"));
  });

  test("the ESLint example works as written", async () => {
    const helper = pathToFileURL(join(REPO_ROOT, "eslint/index.mjs")).href;
    const file = join(tempDir(), "eslint.config.mjs");
    writeFileSync(file, eslintExample(SETUP).replace("@dovindustries/standards/eslint", helper));
    const { default: example } = await import(pathToFileURL(file).href);
    // What the example expects the project's existing config to register.
    const existing = {
      files: ["**/*.{ts,tsx}"],
      languageOptions: { parser: tseslint.parser },
      plugins: { "@typescript-eslint": tseslint.plugin, "import-x": importX },
    };
    const config = [existing, ...example];
    const errors = (code, filename) =>
      new Linter().verify(code, config, { filename }).map((problem) => problem.message);

    assert.match(errors("db.auth.getUser();", "app/page.ts").join(), /^auth boundary/);
    assert.match(errors("const { auth } = db;", "app/page.ts").join(), /^auth boundary/);
    assert.match(errors('import "example-ai-sdk";', "app/page.ts").join(), /^ai boundary/);
    assert.deepEqual(errors("db.auth.getUser();", "lib/auth/user.ts"), []);
    assert.deepEqual(errors('import "example-ai-sdk";', "lib/ai/model.ts"), []);
    assert.match(errors("// @ts-ignore\nconst a = 1;", "scripts/run.mjs").join(), /ts-expect/);
    assert.match(errors("export const a: any = 1;", "lib/a.ts").join(), /Unexpected any/);
  });
});

describe("versions", () => {
  test("every version the docs tell projects to pin is the current one", () => {
    const pins = PINNING_DOCS.matchAll(
      /(?:dovindustries-standards(?:#|\/\S*@)|version: )v([\d.]+)/g,
    );
    const pinned = [...pins].map((m) => m[1]);

    assert.ok(pinned.length > 0);
    assert.deepEqual([...new Set(pinned)], [version]);
  });

  test("the workflow the docs tell projects to call exists", () => {
    const paths = [...PINNING_DOCS.matchAll(/uses: shrmanator\/dovindustries-standards\/(\S+)@/g)];

    assert.ok(paths.length > 0);
    for (const [, path] of paths) assert.ok(existsSync(join(REPO_ROOT, path)), path);
  });

  test("every picture and link in the README points at a file that exists", () => {
    const targets = [...README.matchAll(/(?:src|srcset)="([^"]+)"|\]\(([^)#]+)\)/g)]
      .map((match) => match[1] ?? match[2])
      .filter((target) => !/^https?:/.test(target));

    assert.ok(targets.length > 0);
    for (const target of targets) assert.ok(existsSync(join(REPO_ROOT, target)), target);
  });

  test("the changelog has an entry for the current version", () => {
    assert.match(read("CHANGELOG.md"), new RegExp(`^## ${version.replaceAll(".", "\\.")}$`, "m"));
  });
});
