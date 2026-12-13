import js from "@eslint/js";
import globals from "globals";
import { thresholds } from "./eslint/index.mjs";

// The standards repo follows its own rules.
export default [
  { ignores: ["node_modules/**"] },
  js.configs.recommended,
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.mjs"],
    ignores: ["**/*.test.mjs"],
    rules: thresholds,
  },
];
