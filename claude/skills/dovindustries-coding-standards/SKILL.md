---
name: dovindustries-coding-standards
description: dovindustries coding checklists and how to enforce a swappable boundary with lint. Use before planning or reviewing a code change, when adding an outside service (auth, database, AI, email, payments), or when a boundary lint rule fires.
---

# dovindustries coding standards

The rules in `.claude/rules/dovindustries-coding-rules.md` are always loaded.
This skill holds the detailed checklists and the lint how-to.

## Checklists

Review every diff against the first three. Open another checklist only when the
change touches that area.

- `checklists/dovindustries-code-smells-checklist.md`: every change.
- `checklists/dovindustries-coding-standard-checklist.md`: every change.
- `checklists/dovindustries-testing-checklist.md`: every change with tests.
- `checklists/dovindustries-feature-plan-checklist.md`: planning a feature.
- `checklists/dovindustries-bug-fixing-checklist.md`: fixing a bug.
- `checklists/dovindustries-git-workflow-checklist.md`: branches, commits, PRs.
- `checklists/dovindustries-ux-ui-design-psychology-checklist.md`: UI behavior.
- `checklists/dovindustries-satisfying-press-guide.md`: press and tap feedback.
- `checklists/dovindustries-github-readme-standards-checklist.md`: READMEs.

The checklists name no vendor. For a framework, database, host, UI kit, or AI
API, follow "Vendor knowledge" in the rules file: the vendor's own skill or
docs, at the time of the task.

## Adding a boundary

A boundary that lives only in prose erodes. When you put an outside service
behind a folder, add its lint rule in the same change, and show the rule failing
once on a file outside the folder.

**TypeScript.** In `eslint.config.mjs`:

```js
import { boundaries, noSilencing, thresholds } from "@dovindustries/standards/eslint";

const source = ["{app,components,hooks,lib}/**/*.{ts,tsx}"];

export default [
  { files: source, rules: thresholds },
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
extend = ".claude/dovindustries-ruff.toml"

[lint.flake8-tidy-imports.banned-api]
"example_db".msg = "database boundary: database calls belong in app/db/."

[lint.per-file-ignores]
"app/db/**" = ["TID251"]
```

## Existing code

Lint only changed files in CI. New and edited files must be clean; the backlog
is fixed as it is touched.
