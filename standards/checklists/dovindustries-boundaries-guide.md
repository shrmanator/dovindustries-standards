# dovindustries boundaries guide

How to put an outside service behind one folder and keep it there.

## Adding a boundary

A boundary that lives only in prose erodes. When you put an outside service
behind a folder, add its lint rule in the same change, and show the rule failing
once on a file outside the folder.

**TypeScript.** In `eslint.config.mjs`:

```js
import {
  boundaries,
  importCycles,
  noSilencing,
  thresholds,
  typescriptRules,
} from "@dovindustries/standards/eslint";

const source = ["{app,components,hooks,lib}/**/*.{ts,tsx}"];

// The project's existing config registers the TypeScript parser, the
// "@typescript-eslint" plugin and an import plugin ("import-x" here).
export default [
  { files: source, rules: { ...thresholds, ...typescriptRules } },
  { files: source, ...importCycles("import-x") },
  { files: ["**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}"], ...noSilencing },
  ...boundaries([
    {
      name: "auth",
      files: source,
      allowIn: ["lib/auth/**"],
      syntax: [
        "MemberExpression[object.property.name='auth']",
        "VariableDeclarator > ObjectPattern > Property[key.name='auth']",
      ],
      message: "Auth calls belong in lib/auth/. Use getCurrentUser().",
    },
    {
      name: "ai",
      files: source,
      allowIn: ["lib/ai/**"],
      imports: ["example-ai-sdk"],
      message: "AI model calls belong in lib/ai/.",
    },
  ]),
];
```

`imports` takes package names and covers their subpaths, `import()` and
`require()`. `syntax` takes ESLint selectors for vendor calls that don't show up
as an import. Each boundary is its own rule, so boundaries don't override each
other or the project's own rules.

**Python.** In the project's `ruff.toml`, which extends the shared config:

```toml
extend = ".dovindustries/ruff.toml"

[lint.flake8-tidy-imports.banned-api]
"example_db".msg = "database boundary: database calls belong in app/db/."

[lint.per-file-ignores]
"app/db/**" = ["TID251"]
```

## Existing code

Lint only changed files on push. New and edited files must be clean; the backlog
is fixed as it is touched.
