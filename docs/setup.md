# Setting up a project

The [README](../README.md) has the short version. This is the whole of it: what
`setup` does, and each step by hand.

## A new project

1. Create the app with the framework's own tool, in a git repository. For a
   Python project, a `pyproject.toml` is enough.
2. From the project root:

   ```sh
   npx github:shrmanator/dovindustries-standards#v0.20.0 setup
   ```

3. Do what it lists under "Next", then run the gate and commit.

`setup` runs [step 1](#1-add-the-rules-and-checklists) below, then adds what the gate is missing:

- **JavaScript or TypeScript:** the gate's `package.json` scripts, and the
  standards' copies and lockfile in `.prettierignore`. It installs the gate's
  tools with the project's package manager, which picks their versions
  (`--no-install` lists them instead).
- **ESLint:** with no ESLint config, it asks whether to create one with the
  shared rules, and installs their plugins. Only a person at a terminal is
  asked; programs never are, so nothing is created on anyone's behalf.
  If ESLint cannot load the new config, `setup` puts every file it changed
  back as it was and says why.
- **Python:** `[tool.ruff]`, `[tool.mypy]` and `[tool.pytest.ini_options]` in
  `pyproject.toml`, and the gate's tools in `requirements-dev.txt`. A project
  with no `package.json` gets one from npm that only installs the standards,
  which the push check runs, and `node_modules/` in `.gitignore`. Its gate
  stays the Python gate.

The project owns these files, so `setup` only adds: a script, table or line
that is there is never changed. The one exception is the version of
`@types/node`: if npm refuses the tools because it is too old for them, `setup`
moves it to the version of Node you are running, and says so. An existing
ESLint config is code, so `setup` gives the lines to add instead of editing it.
Running `setup` again changes nothing, so it is safe on an existing project too.

`setup` stops before changing a file that has edits git has not committed, so
`git restore` and `git clean` can always undo it.

## Updating

From the project root, after `npm install` (or the project's package manager)
in a fresh clone:

```sh
npx --no dovindustries-standards update
```

It finds the newest release on GitHub, installs it with the project's package
manager, pinned to that release's tag, then refreshes the rules, checklists
and hooks from it. The lockfile records the exact commit installed. It changes
nothing while `package.json` or the lockfile has changes git has not
committed.

`--no` runs only the copy installed in the project: without it, npx fetches a
package of that name from the npm registry when none is installed.

A project on v0.15.0 or older has no `update` yet. Move it once with:

```sh
npx github:shrmanator/dovindustries-standards#v0.20.0 update
```

## An existing project, by hand

### 1. Add the rules and checklists

From the project root:

```sh
npx github:shrmanator/dovindustries-standards#v0.20.0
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
- **A git pre-push hook in this clone**, which runs every check before every
  push, from any agent or person, and refuses the push when one fails: the
  standards are up to date, the change and its Python files are within the
  size limits, a change over 400 lines has its architecture note, new app code
  has a test, the Python files have type hints and add no circular import, and
  the gate passes. A commit line `Large-change: <reason>` skips the change-size
  limit and the note, and `No-test: <reason>` the test, for the push that brings
  it; later pushes of the branch count only what is new since. The checks run on
  the files checked out, so the hook refuses a push of another branch, and lets
  a push that only deletes branches or sends tags through unchecked. Sync leaves
  a pre-push hook of your own, or a hooks folder set with `core.hooksPath`, as
  it is, and says so.
- **A `prepare` script in `package.json`**, once it installs the standards:
  `dovindustries-standards hook || exit 0`. `.git/hooks` isn't committed, so a
  fresh clone has no push check until this script, sync or `setup` runs there.
  Package managers run it after installing a project's packages (Yarn 2 and
  later only run `postinstall`, so there it has that name). An install without
  dev dependencies, such as a production one, still succeeds. If the project's
  `prepare` already runs something else, sync leaves it and says what to add,
  and the push check fails until it's added.
- **Two hooks in `.claude/settings.json`**, keeping any settings already
  there. Claude Code lints each file as it is written. It also runs the gate
  before a `git push` that git's own hook won't check: where that hook isn't
  installed, or the push uses `--no-verify`. It checks the repository the
  push runs in, following a `cd` or `git -C` in the command. That hook is set to block when it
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
pnpm add -D github:shrmanator/dovindustries-standards#v0.20.0 typescript-eslint eslint-plugin-import-x eslint-import-resolver-typescript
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
  TypeScript must be strict: `strict` on, with neither `noImplicitAny` nor
  `strictNullChecks` turned back off, in `tsconfig.json` and the configs it
  `references`. Otherwise the type check passes code it never really checked.
  A project that can't turn one on yet writes why on the same line, as in
  `"strict": false, // 900 old errors to clear first`.
- **Python:** a Ruff config (lint and format), a pyright or mypy config
  (types), and tests (a `tests/` folder or a pytest config). mypy must have
  `check_untyped_defs = true` or `strict = true`; without one, mypy skips the
  body of every function that has no type hints.

### 4. Push checks and optional settings

On every push, the hook runs in order:

- `--check`, at the repository root: fails if the project's copy of the
  standards is out of date.
- `change-size`: fails over 1000 lines. Added lines count in full and removed
  lines count a quarter. Lockfiles, the standards' own copies, and files
  marked `linguist-generated` in `.gitattributes` aren't counted. Add a
  `Large-change: <reason>` line in a commit message to skip it.
- `change-note`: fails over 400 lines, counted the same way, unless a commit
  message in the change has the architecture note: lines that start with
  `How it fits:`, `Why this way:`, `What could go wrong:` and
  `How we know it works:`. It sees that the note is there, not whether it is
  any good. `Large-change: <reason>` skips this too.
- `change-tests`: fails if the change adds 100 or more lines of app code
  (JavaScript, TypeScript or Python) and nothing to a test. Files marked
  `linguist-generated`, type declarations (`.d.ts`) and removed lines aren't
  counted. It sees that a test changed, not whether it tests the new code. Add
  a `No-test: <reason>` line in a commit message to skip it.
- `file-size`: fails if a Python file the change adds or edits is over 400
  lines of code. Ruff has no rule for file length.
- `type-hints`: fails if a function in a Python file the change adds or edits
  lacks type hints. Tests are left out, and a function that returns nothing
  needn't say so. To leave out more, such as generated code, add
  `"app/gen/**" = ["ANN"]` to `[lint.per-file-ignores]` in the project's Ruff
  config, or a `noqa` that names the rule and says why.
- `import-cycles`: fails if the change adds a circular import between Python
  files, and shows the way round. One inside a function counts, since that only
  hides the circle; one under `if TYPE_CHECKING:` doesn't, and neither does a
  circle that was there before. To accept one, leave a file in it out with
  `exclude = ["app/plugins.py"]` under `[analyze]` in the project's Ruff config,
  and say why in a comment. ESLint covers this in TypeScript.
- `gate`: the project's format check, type check, lint and tests. It refuses
  to run while one is missing, and every check runs even after one fails. Run
  it on its own too: `npx --no dovindustries-standards gate`. Python checks run
  with the active virtual environment's Python, else `python3`.

With the app at the repository root and standard `format:check` and `lint`
scripts, no extra file is needed. To put the app in a subfolder or override the
defaults, add `dovindustries.json` at the repository root:

```json
{
  "workingDirectory": "frontend",
  "format": "format:changed $BASE",
  "lint": "lint:changed $BASE",
  "branch": "main"
}
```

- **`workingDirectory`** (default `.`): the folder with the code, if it isn't
  the repository root. It must be inside the repository. The rules stay at the root, where agents read them.
- **`format`** (default `format:check`): the format-check script and its
  arguments. `$BASE` stands for the commit to compare with, so existing code
  can check changed files only: `format:changed $BASE`.
- **`lint`** (default `lint`): the lint script and its arguments, with `$BASE`
  as for `format`: `lint:changed $BASE`.
- **`branch`** (default: `origin/HEAD`, then `main` or `master`): the base
  branch to diff against.

For existing code, check format and lint on changed files only: new and
edited files must be clean, and the backlog is fixed as it is touched. A Python project's
dependencies must include its tools: Ruff, the type checker and pytest.

## Why the files are copied in

Every agent and every session read the repository's own files, but not
plugins or settings installed on someone's machine. Copying the files in works
everywhere, and the `--check` step keeps the copies honest.
