# Setting up a project

The [README](../README.md) has the short version. This is the whole of it: what
`setup` does, and each step by hand.

## A new project

1. Create the app with the framework's own tool, in a git repository. For a
   Python project, a `pyproject.toml` is enough.
2. From the project root:

   ```sh
   npx @dovindustries/standards@0.15.0 setup
   ```

3. Do what it lists under "Next", then run the gate and commit.

`setup` runs [step 1](#1-add-the-rules-and-checklists) below, then adds what the gate and CI are missing:

- **JavaScript or TypeScript:** the gate's `package.json` scripts, and the
  standards' copies and lockfile in `.prettierignore`. It installs the gate's
  tools with the project's package manager, which picks their versions
  (`--no-install` lists them instead).
- **ESLint:** with no ESLint config, it asks whether to create one with the
  shared rules, and installs their plugins. Only a person at a terminal is
  asked; programs and CI never are, so nothing is created on anyone's behalf.
  If ESLint cannot load the new config, `setup` puts every file it changed
  back as it was and says why.
- **Python:** `[tool.ruff]`, `[tool.mypy]` and `[tool.pytest.ini_options]` in
  `pyproject.toml`, and the gate's tools in `requirements-dev.txt`, which CI
  installs.
- **CI:** `.github/workflows/dovindustries.yml`, at a repository root.

The project owns these files, so `setup` only adds: a script, table, line or
workflow that is there is never changed. An existing ESLint config is code, so
`setup` gives the lines to add instead of editing it. Running `setup` again
changes nothing, so it is safe on an existing project too.

`setup` stops before changing a file that has edits git has not committed, so
`git restore` and `git clean` can always undo it.

## An existing project, by hand

### 1. Add the rules and checklists

From the project root:

```sh
npx @dovindustries/standards@0.15.0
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
- **A git pre-push hook in this clone**, which runs every check CI runs
  before every push, from any agent or person, and refuses the push when one
  fails: the standards are up to date, the change and its Python files are
  within the size limits, and the gate passes. It reads them from
  `.github/workflows/dovindustries.yml`, so nothing is skipped when CI can't
  run. A commit line `Large-change: <reason>` skips the change-size limit, as
  the `large-change` label does on a pull request. `.git/hooks` isn't
  committed, so each clone gets the hook when sync or `setup` runs there. Sync
  leaves a pre-push hook of your own, or a hooks folder set with
  `core.hooksPath`, as it is, and says so.
- **Two hooks in `.claude/settings.json`**, keeping any settings already
  there. Claude Code lints each file as it is written. It also runs the gate
  before a `git push` that git's own hook won't check: where that hook isn't
  installed, or the push uses `--no-verify`. That hook is set to block when it
  crashes or times out, so a broken hook never lets a push through.

Commit the result. If the project has its own write hook that lints, remove it
so files aren't linted twice.

Agents that read `AGENTS.md` get the rules with no more setup. Any other tool
can run the hooks directly: `node .dovindustries/hooks/lint-on-write.mjs <file>`
lints a file, and the gate command runs the gate.

### 2. Turn on lint

**TypeScript.** `setup` installs the package. To install it by hand, with
the three plugins its rules use:

```sh
pnpm add -D @dovindustries/standards@0.15.0 typescript-eslint eslint-plugin-import-x eslint-import-resolver-typescript
```

Then add the rule set to `eslint.config.mjs`, after the project's own config:

```js
import { defineConfig } from "eslint/config";
import standards from "@dovindustries/standards/eslint/recommended";

export default defineConfig([
  // The project's own config stays first.
  { extends: [standards] },
]);
```

It holds the size limits, no silenced check without a reason, no `any`, no
unused code and no circular imports. The three plugins are peer dependencies:
the project and the rule set share one copy of each, because ESLint refuses
to load two different copies of one plugin.

**Boundaries and finer control.** `@dovindustries/standards/eslint` has the
same rules in parts, plus `boundaries()`, for a project that wires its own
plugins:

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
    # Pin the full commit of the release you reviewed, never a moving tag.
    uses: shrmanator/dovindustries-standards/.github/workflows/gate.yml@<full-commit-of-0.15.0>
    with:
      version: <full-commit-of-0.15.0>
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
  `npx @dovindustries/standards@0.15.0 gate`.

Settings, all optional, under `with:`:

- **`working-directory`** (default `.`): the folder with the code, if it isn't
  the repository root. The rules stay at the root, where agents read them.
- **`format`** (default `format:check`): the format-check script and its
  arguments. `$BASE` stands for the commit to compare with, so existing code
  can check changed files only: `format:changed $BASE`.
- **`lint`** (default `lint`): the lint script and its arguments, with `$BASE`
  as for `format`: `lint:changed $BASE`.
- **`install`** (default: chosen from the lockfile): the command that installs
  dependencies. By default, pnpm, yarn or npm by lockfile, then
  `requirements-dev.txt` or `requirements.txt`.
- **`node-version`** (default: the newest LTS): the Node version. Pin it, so a
  new Node release can't change your tests under you.
- **`python-version`** (default: the newest 3.x): the Python version.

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
