/**
 * The whole dovindustries rule set for ESLint, ready to use:
 *
 *   import { defineConfig } from "eslint/config";
 *   import standards from "@dovindustries/standards/eslint/recommended";
 *   export default defineConfig([{ extends: [standards] }]);
 *
 * It needs typescript-eslint, eslint-plugin-import-x and
 * eslint-import-resolver-typescript in the project. They are optional peer
 * dependencies, not dependencies, so the project and these rules share one
 * copy of each: ESLint refuses to load two different copies of one plugin.
 *
 * package.json lists them only in peerDependenciesMeta, with no version. pnpm
 * still links the project's own copies, and npm, which refuses to install over
 * the version of even an optional one, has none to compare.
 */
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import tseslint from "typescript-eslint";
import { importCycles, noSilencing, thresholds, typescriptRules } from "./index.mjs";

const CODE = ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"];
const TYPESCRIPT = ["**/*.{ts,tsx,mts,cts}"];
const cycles = importCycles("import-x");

/** @type {import("eslint").Linter.Config[]} */
export const recommended = [
  { name: "dovindustries/limits", files: CODE, rules: thresholds },
  { name: "dovindustries/no-silencing", files: CODE, ...noSilencing },
  {
    name: "dovindustries/typescript",
    files: TYPESCRIPT,
    plugins: { "@typescript-eslint": tseslint.plugin },
    languageOptions: { parser: tseslint.parser },
    rules: typescriptRules,
  },
  {
    name: "dovindustries/import-cycles",
    files: CODE,
    plugins: { "import-x": importX },
    settings: {
      ...cycles.settings,
      "import-x/resolver-next": [createTypeScriptImportResolver(), createNodeResolver()],
    },
    rules: cycles.rules,
  },
];

export default recommended;
