# dovindustries standards

Shared coding standards for every dovindustries project, and the automatic
checks that enforce them.

Written rules get skipped; checks that fail the build do not. So the limits a
machine can judge (file and function length, complexity, stray logging, and
swappable boundaries) are lint rules. They run on every file an agent writes and
in CI. Everything else is written down for the people and agents reviewing the
change.

## What's inside

| Path               | What it is                                                                      |
| ------------------ | ------------------------------------------------------------------------------- |
| `claude/rules/`    | Rules every Claude session loads: boundaries, limits, quality gate, reporting.  |
| `claude/skills/`   | The detailed checklists, loaded on demand, and how to add a boundary.           |
| `claude/hooks/`    | Lints each JavaScript, TypeScript or Python file an agent writes, as it writes. |
| `eslint/`          | Shared ESLint limits and the `boundaries()` helper.                             |
| `ruff/`            | Shared Ruff config for Python projects.                                         |
| `scripts/sync.mjs` | Copies the standards into a project, and checks that the copy is current.       |

The core idea is **swappable boundaries**: every outside service (auth,
database, AI model, email, payments) sits behind one folder, and lint blocks
calls to it from anywhere else. Swapping a provider means rewriting that one
folder, not hunting through the codebase.

## Vendor knowledge

These standards name no vendor. Vendors change their products, and copied notes
go stale, so the rules hold only practice that lasts.

For vendor-specific work, the rules tell the agent to get current guidance from
the vendor itself: its official agent skill, then its official docs tool, then
its official docs. Skills count only if the vendor publishes them from its own
GitHub organization. Install those per project, following each vendor's own
instructions.

## Add the standards to a project

### 1. Copy in the Claude rules

From the project root:

```sh
npx github:shrmanator/dovindustries-standards#v0.2.0
```

This copies the rules, checklists and hook into `.claude/`, plus the shared Ruff
config in Python projects, and registers the hook in `.claude/settings.json`,
keeping any settings already there. Commit the result.

Every file it manages has `dovindustries-` in its path. Sync updates and removes
those files; it never touches anything else in `.claude/`.

### 2. Turn on lint

**TypeScript.** Install the package:

```sh
pnpm add -D github:shrmanator/dovindustries-standards#v0.2.0
```

Then use it in `eslint.config.mjs`, alongside the project's existing config:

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
`require()`. `syntax` takes ESLint selectors (see ESLint's own docs) for vendor calls that don't show up as an import.

**Python.** Create `ruff.toml` in the project root:

```toml
extend = ".claude/dovindustries-ruff.toml"

[lint.flake8-tidy-imports.banned-api]
"example_db".msg = "database boundary: database calls belong in app/db/."

[lint.per-file-ignores]
"app/db/**" = ["TID251"]
```

The hook lints a file only when the project has the linter set up; otherwise it
skips quietly. It reports problems and never edits the file.

### 3. Set up the quality gate

Every project's gate has four checks: format, types, lint and tests.

- **JavaScript or TypeScript:** `package.json` scripts named `format:check`,
  `lint` and `test`, plus `typecheck` when there is a `tsconfig.json`.
- **Python:** a Ruff config (lint and format) and a mypy or pyright config
  (types).

### 4. Add the CI checks

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0 # change-size compares against the base branch
- run: npx --yes github:shrmanator/dovindustries-standards#v0.2.0 --check
- run: npx --yes github:shrmanator/dovindustries-standards#v0.2.0 change-size --base origin/${{ github.base_ref }}
  if: >-
    github.event_name == 'pull_request' &&
    !contains(github.event.pull_request.labels.*.name, 'large-change')
```

`--check` fails if the project's copy of the standards is out of date or its
gate is missing a check. `change-size` fails a pull request over 1000 lines.
Added lines count in full and removed lines count a quarter. Lockfiles, the
standards' own copies, and files marked `linguist-generated` in
`.gitattributes` aren't counted. Pass `--max` to set another limit, or label a
pull request `large-change` to skip the check.

Run the project's gate in CI as well. For existing code, lint only changed
files: new and edited files must be clean, and the backlog is fixed as it is
touched. The Python 400-line limit is checked at write time only, because Ruff
has no rule for it.

## Updating a project

Change the version in the commands above, run step 1 again, and commit. Projects
move to a new version when they choose, so a change here never breaks another
project's build without warning.

## Why the files are copied in

Claude Code cloud sessions read a repository's own `.claude/` folder, but they
don't install the plugins its settings list. Copying the files in works on every
machine, in every session, and in CI. The `--check` step keeps the copies honest.

## Changing a standard

1. Edit the rule, checklist or config.
2. If a machine can check it, add or change the lint rule, with a test that
   fails without it.
3. Run `npm run lint`, `npm run format:check` and `npm test`.
4. Bump the version in `package.json` and the commands in this README, and add
   an entry to `CHANGELOG.md`. The tests fail if the three disagree.
5. Push to `master`. Once CI passes, it tags the new version `v<version>`.

Development needs Node 22 or later, and Ruff for the Python
tests.
