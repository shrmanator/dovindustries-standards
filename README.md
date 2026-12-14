# dovindustries standards

Shared coding standards for every dovindustries project, and the automatic
checks that enforce them.

Written rules get skipped; checks that fail the build do not. So the limits a
machine can judge (file and function length, complexity, stray logging, and
swappable boundaries) are lint rules. They run in CI, and on every file an agent
writes where the agent supports a write hook. Everything else is written down
for the people and agents reviewing the change.

The standards are for every person and every coding agent, not one tool. The
rules go in the project's `AGENTS.md`, and the checklists are plain files.

## What's inside

| Path                    | What it is                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `standards/rules.md`    | The rules: boundaries, vendor knowledge, limits, quality gate, review, report.               |
| `standards/checklists/` | The detailed checklists, and how to add a boundary.                                          |
| `hooks/`                | Lints one JavaScript, TypeScript or Python file the moment it is written.                    |
| `eslint/`               | Shared ESLint limits, `noSilencing` and the `boundaries()` helper.                           |
| `ruff/`                 | Shared Ruff config for Python projects.                                                      |
| `scripts/`              | The command: sync, `setup`, `--check`, `gate`, and the `change-size` and `file-size` checks. |

The core idea is **swappable boundaries**: every outside service (auth,
database, AI model, email, payments) sits behind one folder, and lint blocks
calls to it from anywhere else. Swapping a provider means rewriting that one
folder, not hunting through the codebase.

## Vendor knowledge

These standards name no vendor. Vendors change their products, and copied notes
go stale, so the rules hold only practice that lasts.

For vendor-specific work, the rules say to get current guidance from
the vendor itself: its official agent skill, then its official docs tool, then
its official docs. Skills count only if the vendor publishes them from its own
GitHub organization. Install those per project, following each vendor's own
instructions.

## Start a new project

1. Create the app with the framework's own tool, in a git repository. For a
   Python project, a `pyproject.toml` is enough.
2. From the project root:

   ```sh
   npx github:shrmanator/dovindustries-standards#v0.6.0 setup
   ```

3. Do what it lists under "Still to do", then run the gate and commit.

`setup` runs step 1 below, then adds what the gate and CI are missing:

- **JavaScript or TypeScript:** the gate's `package.json` scripts, and the
  standards' copies and lockfile in `.prettierignore`. It lists the tools to
  install, with the project's package manager, which picks their versions.
- **Python:** `[tool.ruff]`, `[tool.mypy]` and `[tool.pytest.ini_options]` in
  `pyproject.toml`, and the gate's tools in `requirements-dev.txt`, which CI
  installs.
- **CI:** `.github/workflows/dovindustries.yml`, at a repository root.

The project owns these files, so `setup` only adds: a script, table, line or
workflow that is there is never changed. The ESLint config is code, so `setup`
lists what it lacks instead of editing it. Running `setup` again changes
nothing, so it is safe on an existing project too.

## Add the standards to a project

### 1. Add the rules and checklists

From the project root:

```sh
npx github:shrmanator/dovindustries-standards#v0.6.0
```

This puts:

- **The rules** in `AGENTS.md`, between `dovindustries-standards` start and end
  markers. It creates the file if needed and never touches anything outside
  the markers.
- **The checklists, hooks and shared Ruff config** (Python projects) in
  `.dovindustries/`. Sync owns that folder.
- **An `@AGENTS.md` line in `CLAUDE.md`**, creating the file if needed. Most
  agents read `AGENTS.md` on their own; Claude Code doesn't when a
  `CLAUDE.md` exists, and this line is its own documented fix.
- **Two hooks in `.claude/settings.json`**, keeping any settings already
  there. Claude Code lints each file as it is written, and runs the gate before
  every `git push`, blocking the push when the gate fails. The push hook runs
  what CI runs, read from `.github/workflows/dovindustries.yml`, so it needs no
  CI minutes. It is set to block when it crashes or times out too, so a broken
  hook never lets a push through.

Commit the result. If the project has its own write hook that lints, remove it
so files aren't linted twice.

Agents that read `AGENTS.md` get the rules with no more setup. Any other tool
can run the hooks directly: `node .dovindustries/hooks/lint-on-write.mjs <file>`
lints a file, and the gate command runs the gate.

### 2. Turn on lint

**TypeScript.** Install the package:

```sh
pnpm add -D github:shrmanator/dovindustries-standards#v0.6.0
```

Then use it in `eslint.config.mjs`, alongside the project's existing config:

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

`typescriptRules` bans `any` and unused code (names starting with `_` are
allowed). `importCycles()` bans circular imports; pass the name the project's
import plugin is registered under. `imports` takes package names and covers
their subpaths, `import()` and `require()`. `syntax` takes ESLint selectors (see ESLint's own docs) for vendor calls that don't show up as an import.

**Python.** Create `ruff.toml` in the project root:

```toml
extend = ".dovindustries/ruff.toml"

[lint.flake8-tidy-imports.banned-api]
"example_db".msg = "database boundary: database calls belong in app/db/."

[lint.per-file-ignores]
"app/db/**" = ["TID251"]
```

The hook lints a file only when the project has the linter set up; otherwise it
skips quietly. It uses the ESLint install and Ruff config nearest the file, so
an app in a subfolder is linted with its own setup. It reports problems and
never edits the file.

### 3. Set up the quality gate

Every project's gate has four checks: format, types, lint and tests.

- **JavaScript or TypeScript:** `package.json` scripts named `format:check`,
  `lint` and `test`, plus `typecheck` when there is a `tsconfig.json`.
- **Python:** a Ruff config (lint and format), a pyright or mypy config
  (types), and tests (a `tests/` folder or a pytest config). mypy must have
  `check_untyped_defs = true` or `strict = true`; without one, mypy skips the
  body of every function that has no type hints.

### 4. Add the CI checks

Create `.github/workflows/dovindustries.yml`:

```yaml
name: dovindustries

on:
  pull_request:
    # labeled/unlabeled: adding or removing the large-change label re-runs the size check.
    types: [opened, synchronize, reopened, labeled, unlabeled]
  push:
    branches: [main]

jobs:
  gate:
    uses: shrmanator/dovindustries-standards/.github/workflows/gate.yml@v0.6.0
    with:
      version: v0.6.0
```

It runs, in order:

- `--check`, at the repository root: fails if the project's copy of the
  standards is out of date.
- `change-size`, on pull requests: fails over 1000 lines. Added lines count in
  full and removed lines count a quarter. Lockfiles, the standards' own copies,
  and files marked `linguist-generated` in `.gitattributes` aren't counted.
  Label a pull request `large-change` to skip it.
- `file-size`, on pull requests: fails if a Python file the change adds or
  edits is over 400 lines of code. Ruff has no rule for file length.
- `gate`, in `working-directory`: the project's format check, type check,
  lint and tests. It refuses to run while one is missing, and every check
  runs even after one fails. Run it locally too:
  `npx github:shrmanator/dovindustries-standards#v0.6.0 gate`.

Settings, all optional, under `with:`:

| Setting             | Default        | Use                                                                                                                                  |
| ------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `working-directory` | `.`            | The folder with the code, if it isn't the repository root. The rules stay at the root, where agents read them.                       |
| `format`            | `format:check` | The format-check script and its arguments. `$BASE` stands for the commit to compare with, for existing code: `format:changed $BASE`. |
| `lint`              | `lint`         | The lint script and its arguments, with `$BASE` as for `format`: `lint:changed $BASE`.                                               |
| `install`           | from lockfile  | The command that installs dependencies. By default: pnpm, yarn or npm by lockfile, and `requirements-dev.txt` or `requirements.txt`. |
| `node-version`      | latest LTS     | The Node version.                                                                                                                    |
| `python-version`    | latest 3.x     | The Python version.                                                                                                                  |

For existing code, check format and lint on changed files only: new and
edited files must be clean, and the backlog is fixed as it is touched. A Python project's
dependencies must include its tools: Ruff, the type checker and pytest.

## Updating a project

Change the version in the commands above, run step 1 again, and commit. Projects
move to a new version when they choose, so a change here never breaks another
project's build without warning.

## Why the files are copied in

Every agent, every session and CI read the repository's own files, but not
plugins or settings installed on someone's machine. Copying the files in works
everywhere, and the `--check` step keeps the copies honest.

## Changing a standard

1. Edit the rule, checklist or config.
2. If a machine can check it, add or change the lint rule, with a test that
   fails without it.
3. Bump the version in `package.json` and the commands in this README, and add
   an entry to `CHANGELOG.md`. The tests fail if the three disagree.
4. Run `node scripts/cli.mjs .` to refresh this repo's own copy of the
   standards (`AGENTS.md`, `.dovindustries/`, `.claude/`): the repo follows
   its own rules, and CI fails while the copy is out of date.
5. Run `node scripts/cli.mjs gate`: format check, type check, lint and tests.
6. Push to `master`. CI runs the same shared workflow projects use, then tags
   the new version `v<version>`.

Development needs Node 22 or later, and Ruff for the Python
tests.
