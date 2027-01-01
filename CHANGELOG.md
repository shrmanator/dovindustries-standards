# Changelog

## 0.20.0

- **A fresh clone gets its push check.** `.git/hooks` isn't committed, so a
  new clone had no push check until someone ran sync there, and a bad push
  from one, such as the copies cloud sessions make, went through. Sync, `setup`
  and `update` now add a `prepare` script to the `package.json` that installs
  the standards, which gives a clone its push check as soon as its packages
  are installed. The push check fails while that script is missing.
- **A change over 400 lines needs its architecture note.** The note was only
  a written rule, and most big changes went out without it. The push check now
  looks for its four parts in the change's commit messages, or for a
  `Large-change: <reason>` line. `change-note` runs it by hand.
- **New app code needs a test.** The push check fails a change that adds 100 or
  more lines of app code and nothing to a test, unless a commit message says
  why in a `No-test: <reason>` line. `change-tests` runs it by hand.
- **The checklists are for reference.** The rules asked for every change to be
  reviewed against three of them, 12,000 words in all. They now say to open
  one when a change touches its area.

## 0.19.3

- `setup` installs its tools in a new Next.js project that uses npm. Such a
  project can list older Node types than Vitest accepts, and npm then refused
  to install any of the tools, the standards included. When npm refuses for
  that reason, `setup` now moves `@types/node` to the version of Node in use,
  and says so. pnpm and yarn only warn about it, so nothing changes there.

## 0.19.2

- npm installs the standards in a project with Next.js's ESLint setup. That
  setup brings an older import resolver, and npm refused to install over the
  version the standards named for it, though they need it only as an option.
  They no longer name a version for any of the three ESLint plugins. pnpm still
  links the project's own copies.

## 0.19.1

- The rules tell agents never to skip the push check, with `--no-verify` or any
  other way, and to stop and say so when they can't fix what it reports. Only
  Claude Code has a second check that catches a skipped push.

## 0.19.0

- No new circular imports in Python, as in TypeScript. The push check has a new
  step, `import-cycles`, that fails when the change adds an import that leads
  back to its own file, and shows the way round. One inside a function counts,
  since that only hides the circle; one under `if TYPE_CHECKING:` doesn't.
- Circles that were there before block nothing. Breaking one up is a change of
  its own.
- To accept one, leave a file in it out with `exclude` under `[analyze]` in the
  project's Ruff config, and say why in a comment.
- It needs a Ruff that can tell typing imports apart. With an older one the
  check fails and says to update it.

## 0.18.0

- Python functions need type hints. The push check has a new step,
  `type-hints`, that fails when a function in a Python file the change adds or
  edits has a parameter or a result without one, and the write hook says so as
  the file is written. Tests are left out, and a function that returns nothing
  needn't say so.
- Old files block nothing until someone edits them, as with the other limits.
  Expect to add type hints to the ones you touch.
- To leave out more, ignore `ANN` for a folder in the project's Ruff config, or
  add a `noqa` that names the rule and says why.

## 0.17.0

- The gate refuses a TypeScript project that isn't strict: one that turns
  `strict` off, or `noImplicitAny` or `strictNullChecks` back off, in
  `tsconfig.json`, what it inherits, or the configs it `references`. The type
  check passed such a project without really checking it. The project's own
  TypeScript reads the settings, so one that is strict by default needs
  nothing.
- A project that can't turn a setting on yet writes why on the same line, as
  in `"strict": false, // 900 old errors to clear first`.

## 0.16.10

- Stopping the push check stops it at once on Linux and macOS. It took a check
  that had already ended for one still running, waited four seconds for it, and
  reported that it would not stop.
- The test for this starts its check the way the hook does. Before, it could
  pass only on Windows.

## 0.16.9

- From Claude Code, the push check also treats any mention of `hooksPath`,
  `--config-env`, or a `GIT_CONFIG...` setting in the command as turning off
  git's own hook, and checks the push itself.
- Setup's check for Ruff runs from a private temporary folder, not the shared
  one, where someone else could leave a `ruff.py`.

## 0.16.8

Fixes from a security scan of the standards:

- Sync and setup refuse to write or delete through a symbolic link, such as a
  `.dovindustries` folder that links elsewhere, which would have let them
  delete and overwrite files outside the project.
- Setup's check for Ruff runs from a temporary folder, so it never runs a
  project's own `ruff.py`.
- `workingDirectory` in `dovindustries.json` must be inside the repository;
  the push check blocks, and `update` won't install, anywhere else.
- From Claude Code, the push check sees `--no-verify` however it is quoted,
  and its relatives (`core.hooksPath`, `--git-dir`, `GIT_DIR`), and checks
  every repository a command pushes from, not only the first.

## 0.16.7

- The push check's command reader matches the shell in two more places: a
  backslash joins lines only before a line feed, not a carriage return, and
  `\'` inside `$'...'` doesn't end the string.

## 0.16.6

- From Claude Code, the push check finds a push inside a substitution, such
  as `out=$(git push 2>&1)`, and follows a backslash at the end of a line,
  which joins two lines into one command. `$'...'` quoting counts as text it
  can't follow.

## 0.16.5

- From Claude Code, the push check reads a command with its quoting: a `;`,
  bracket or space inside quotes is text, as in
  `git commit -m "fix (x" && git push`, and a quoted or commented-out
  `git push` is not a push. A variable in double quotes still counts as one
  it can't follow; in single quotes it is plain text.

## 0.16.4

- From Claude Code, a `cd` inside brackets, as in `(cd app) && git push`, no
  longer moves where the push check looks: the brackets run a subshell, so
  the push runs from the folder outside them.

## 0.16.3

- A tag pushed onto a branch, such as `git push origin v1.0:main`, is checked
  like a branch: what a ref lands as on the remote decides whether it is a
  tag.
- From Claude Code, a folder the shell works out itself (`cd $DIR`, `cd ~`,
  `cd -`) or one that is no repository leaves the check on the folder the
  command starts in, rather than on a guess.

## 0.16.2

- The push check checks what is actually pushed. git's hook reads the refs
  being pushed: a push of a branch other than the one checked out is refused,
  since the checks run on the files checked out, and a push that only deletes
  branches or sends tags runs no checks.
- From Claude Code, the push check checks the repository the push runs in,
  following a `cd` or `git -C` in the command, not always the session's.
- A `Large-change:` line covers the push that brings it. Later pushes of the
  branch count only what is new since the last push, instead of skipping the
  size limit for good.

## 0.16.1

- Every command the standards suggest runs the copy installed in the project
  (`npx --no dovindustries-standards ...`). The push check's "out of date"
  message pointed at npm, where 0.16 isn't published, and the documented
  `npx dovindustries-standards update` would fetch whatever package of that
  name the npm registry served when none was installed.
- A mistyped command, such as `updat`, says it is an unknown command, instead
  of "project folder not found".
- Projects on v0.15.0 or older have no `update`: the README and setup guide say
  how to move them once.
- A repository's first push no longer fails its size checks, and with no
  remote branch to compare with, `$BASE` scripts get a commit id instead of
  `HEAD~1`, which the gate refused.
- A project only in a subfolder no longer passes the push unchecked: the push
  is blocked until `dovindustries.json` names the folder. `update` installs in
  that folder.
- `dovindustries.json` no longer takes `version`. It outranked package.json and
  `update` never changed it, so after an update every push was blocked. The
  pin is package.json's.
- Beside Python, an npm tool such as pyright no longer makes a project
  JavaScript: that takes a tsconfig.json, a lint, format-check or typecheck
  script, or a runtime dependency.
- The Python checks run with the active virtual environment's Python, where
  one is active. `setup` says how to install the gate's Python tools when they
  are missing.
- `update` says which release the project moved from.
- The license lets dovindustries' own projects install and run the standards.

## 0.16.0

- `dovindustries-standards update` moves a project to the newest release in
  one command: it finds the newest version tag on GitHub, installs it with the
  project's package manager, and refreshes the rules, checklists and hooks
  from the new copy.
- Beside Python, a package.json makes a project JavaScript too only with a
  lint or format-check script, or a dependency other than the standards. A
  Python-only project that adds a `gate` script keeps its Python gate.

## 0.15.0

- The rules no longer set a reply format for agents.
- The push hook streams each check's output live, tagged with the check name
  and elapsed seconds, instead of printing nothing until the end, so a long
  gate no longer looks like a hang. Failure reports keep their last-lines
  tail and fix hints unchanged.
- The standards are proprietary and no longer go to npm. Projects install a
  release from its tag on GitHub:
  `npx github:shrmanator/dovindustries-standards#v0.15.0 setup`, which pins
  that tag in `package.json`.
- GitHub Actions is gone: projects get no workflow, and this repository has
  none. The push hook is the gate, and reads its settings from the project
  itself, with an optional `dovindustries.json` for a subfolder or other
  scripts. Before, it skipped every check when the workflow file was missing.
- A Python-only project could not push: the push check needs the standards
  installed, and there was no `package.json` to install them from. `setup`
  now installs them with npm, which makes a `package.json` holding only them,
  and adds `node_modules/` to `.gitignore`. Such a `package.json` doesn't
  make the project a JavaScript one, so its gate stays the Python gate.
- `Large-change: <reason>` in a commit message skips the change-size check,
  in place of a pull request label.
- The push hook never fetches the standards from a remote tag: without an
  installed copy it blocks with the install command, and the pin is read from
  `dovindustries.json`, the `package.json` dependency or the lockfile.
- The push hook no longer passes git's repository variables to the checks.
  Git sets them for its hooks, and a test that ran git in a temporary folder
  acted on the repository being pushed instead.
- A killed hook now kills its checks' whole process tree, so stopped shells
  leave no gate running behind them.

## 0.14.0

- With no ESLint config, `setup` asks whether to create one that extends the
  shared rules, and installs their plugins. Only a person at a terminal is
  asked; programs and CI never are. It runs ESLint on the new config, and if
  ESLint cannot load it, puts `package.json`, the lockfile and the config
  back as they were and says why.
- For an existing ESLint config, `setup` gives the exact lines and install
  command to add the shared rules. It still never edits the file.
- `setup` stops, changing nothing, if a file it would change has edits git
  has not committed, so git can always undo it.

## 0.13.0

- `@dovindustries/standards/eslint/recommended` is the whole ESLint rule set,
  ready to use with one `extends` line, as ESLint's own docs describe for
  shared configs. It registers its plugins itself.
- typescript-eslint, eslint-plugin-import-x and
  eslint-import-resolver-typescript are optional peer dependencies, so a
  project and the rule set share one copy of each. ESLint refuses to load
  two different copies of one plugin.
- Tested on ESLint 9 and 10, with npm and pnpm, alone and alongside
  Next.js's own ESLint config.

## 0.12.1

- The fix hint for the complexity rule asks for a split by job, each part
  named for what it does, rules out a split made only to lower the number,
  and points to the code smells checklist. It no longer suggests returning
  early, which flattens nesting but leaves complexity as it was.

## 0.12.0

- `setup` installs the tools the gate needs itself, with the project's
  package manager, instead of listing the command under "Next". A spinner
  shows while it works, for a person at a terminal; programs, CI and anyone
  who sets `ACCESSIBLE` get one plain line. If installing fails, the command
  goes under "Next" with the last lines of the error.
- `setup --no-install` leaves installing to you, as before.

## 0.11.1

- The bear has an iridescent sheen: its colour shifts along diagonal bands,
  pink through purple and blue to teal, in the standard terminal colours.

## 0.11.0

- `setup` opens with the dovindustries bear, in purple, at half the size of
  the original drawing. Only a person at a terminal sees it; programs, files
  and CI get the words alone.

## 0.10.0

- `setup` reads like an installer: a ✓ for each thing it did and a numbered
  "Next" list. Colour shows only for a person at a terminal, through Node's
  own `util.styleText`, which leaves it out for programs, files, CI and
  anyone who sets `NO_COLOR`. Agents read the same words, without codes.
- `setup` installs the standards from npm, as `@dovindustries/standards`.
- Needs Node 22.13 or later, where `util.styleText` is stable and checks the
  terminal and `NO_COLOR` itself.

## 0.9.2

- The standards are open source, under the MIT license, and ready to publish
  to npm as `@dovindustries/standards`. CI publishes each new version through
  npm's trusted publishing once the first one is published by hand; see
  CONTRIBUTING.md.

## 0.9.1

- The push hook stops when a clone's installed standards aren't the version
  the project pins, and says how to update: "This clone has
  @dovindustries/standards installed v0.5.1, but the project pins v0.9.0 …
  Run `npm install`". It used to run the outdated copy, which failed for
  confusing reasons after an upgrade.

## 0.9.0

- Failures say how to fix them. When the write hook or the push hook reports
  a rule, it adds one short line on the fix that rule is there for, such as
  "Split the function into smaller named steps that each do one thing. Don't
  join lines to fit." Research on AI code repair finds that messages which
  name the fix get it right more often than ones that only name the problem.
- The change-size advice names both ways to mark a change that can't be split:
  the large-change label, or a `Large-change: <reason>` commit line.

## 0.8.2

- The standards' own repository runs every check before every push, like the
  projects: its CI workflow now has the name projects use
  (`dovindustries.yml`), and the push hook runs the repository's own command,
  since it can't install itself as a package.

## 0.8.1

- When Claude Code's push hook blocks a command that also commits, it says so:
  Claude Code runs none of a blocked command, so the commit didn't happen
  either. Commit on its own, then push.

## 0.8.0

- The push hook runs every check CI runs, not only the gate: the standards
  are up to date, the change and its Python files are within the size limits,
  and the gate passes. Nothing is skipped when CI can't run. Every check runs
  even after one fails, so one push shows all there is to fix.
- A commit line `Large-change: <reason>` skips the change-size limit before a
  push, as the `large-change` label does on a pull request. A line with no
  reason skips nothing.
- `--check` and sync leave alone a file git ignores inside `.dovindustries/`,
  such as Ruff's cache, rather than calling it out of date or deleting it.

## 0.7.0

- The gate runs before every push, from any agent or person, not only in
  Claude Code. Sync installs a git pre-push hook in the clone it runs in, and
  git refuses the push when the gate fails. A pre-push hook of the project's
  own, or a hooks folder set with `core.hooksPath`, is left alone, and sync
  says so.
- Claude Code's push hook now runs the gate only where git's hook won't (not
  installed, or `--no-verify`), so a push runs the gate once.

## 0.6.1

- A new front page: what the standards do, the four checkpoints, a real
  blocked push, and the one command to start. The step-by-step setup moved to
  `docs/setup.md`, and how to change a standard to `CONTRIBUTING.md`.
- The push hook's message is shorter: "Push blocked: the gate failed.", then
  what the gate reported.

## 0.6.0

- The gate runs before every push. Sync adds a second Claude Code hook that
  runs the gate CI runs, read from `.github/workflows/dovindustries.yml`, when
  an agent runs `git push`, and blocks the push when it fails. It needs no CI
  minutes, and it is set to block when it crashes or times out, so a broken
  hook never lets a push through. Projects pick it up when they sync.

## 0.5.2

- The gate runs a project's tests once. Where the npm `test` script is the
  Python suite (`pytest`), the Python half no longer runs pytest a second time.

## 0.5.1

- The gate runs on Windows. npm, pnpm and yarn are `.cmd` scripts there,
  which Node can only start through the command shell, so the gate now starts
  them that way, as one string. It refuses any script name or argument that
  isn't a plain word (letters, digits and `. : / @ = + - _`), on every
  platform, so nothing it passes can read as shell syntax. CI runs the gate's
  tests on Windows.

## 0.5.0

- `setup`: syncs the standards, then adds what the project's gate and CI are
  missing (package.json scripts and .prettierignore lines, or pyproject.toml
  tables and requirements-dev.txt lines, and the CI workflow), and lists what
  is left to do by hand. It never changes what is there, and a second run
  changes nothing. A new project is the framework's own creator, then `setup`.

## 0.4.0

- Apps in a subfolder (such as `frontend/`): the write hook lints with the
  ESLint install and Ruff config nearest the file, not only the project
  root's, and the shared workflow checks the rules and change size at the
  repository root while installing and running the gate in
  `working-directory`.
- `--check` checks only that the copy of the standards is current, and sync no
  longer lists missing gate checks. The `gate` command, which already refused
  to run with a check missing, is the one place that says so.

## 0.3.2

- `gate --format` and the workflow's `format` setting choose the
  format-check script, as `--lint` and `lint` already did, so a project with
  an unformatted backlog can check changed files only.
- Ruff leaves line length to the formatter, as the JavaScript side does: it
  wraps code and leaves long strings and comments alone.

## 0.3.1

- Removed the Claude Code skill. It only listed the checklists, which
  `AGENTS.md` already points every agent to. Sync deletes it from projects.
- Kept the `@AGENTS.md` line in `CLAUDE.md`: Claude Code does not read
  `AGENTS.md` when a `CLAUDE.md` exists, and this line is its documented fix.

## 0.3.0

- For every agent, not only Claude: the rules go into a managed section of
  `AGENTS.md`, the shared files into `.dovindustries/`, and Claude Code gets
  an `@AGENTS.md` line in `CLAUDE.md`, a skill and the write hook.
- Security basics in the rules: secrets, untrusted input, server-side
  authorization, least privilege, checking dependency names.
- Silenced checks need a reason: disable comments, `@ts-expect-error` and
  skipped tests. `@ts-ignore`, `@ts-nocheck` and focused tests are banned,
  and disable comments that no longer do anything are errors (`noSilencing`).
- TypeScript: `typescriptRules` bans `any` and unused code; `importCycles()`
  bans circular imports and makes sure the import plugin can read TypeScript.
- Python: Ruff also catches likely bugs, catch-all exception handlers and
  swallowed errors, and sorts imports. The gate needs tests, and mypy must
  check functions without type hints.
- `gate` command: runs a project's format check, type check, lint and tests.
- `file-size` command: fails a change that adds or edits a Python file over
  400 lines of code.
- Shared CI workflow (`.github/workflows/gate.yml`): `--check`, the size
  checks and the gate in a few lines of a project's CI.
- `change-size` counts removed lines at a quarter, and a `large-change` label
  skips it.

Upgrading from 0.2.0:

- Run sync. It moves the standards' files to the new layout, removes the old
  copies and replaces the old write hook in `.claude/settings.json`.
- Python projects: change `extend` in `ruff.toml` to
  `".dovindustries/ruff.toml"`, and set `check_untyped_defs = true` for mypy.
- Expect new lint errors: silenced checks without a reason, `any`, unused
  code and import cycles that went unseen before. Fix them in files you
  touch.
- Replace the CI steps with the shared workflow (see the README).

## 0.2.0

- Quality gate: every project needs a format check, a type check, lint and
  tests. `--check` fails while one is missing, and sync lists what is still to
  do.
- `change-size` command: fails a change over 1000 lines, not counting
  lockfiles, generated files or the standards' own copies.
- Rules for small changes and a code review standard, with the review order
  and the standard for approving in the git workflow checklist.

## 0.1.0

First release.

- Claude rules: swappable boundaries, size limits, quality gate, verification,
  reply format, and the architecture note in final reports.
- Vendor knowledge rule: vendor-specific guidance comes from the vendor's own
  official agent skill or docs at task time, never from these standards.
- Vendor-neutral coding checklists as an on-demand Claude skill.
- Lint-on-write hook for JavaScript, TypeScript (ESLint) and Python (Ruff).
- Shared ESLint limits and the `boundaries()` helper.
- Shared Ruff config.
- `dovindustries-standards` command to copy the standards into a project, with
  `--check` for CI.
