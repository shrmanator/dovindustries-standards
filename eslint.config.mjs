import js from "@eslint/js";
import globals from "globals";
import { noSilencing, thresholds } from "./eslint/index.mjs";

// The standards repo follows its own rules, tests included.
export default [
  // The standards' copies of their own files, put here by syncing this repo.
  { ignores: ["node_modules/**", ".dovindustries/**"] },
  js.configs.recommended,
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: globals.node },
    rules: thresholds,
  },
  { files: ["**/*.mjs"], ...noSilencing },
];
