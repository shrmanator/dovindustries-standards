# AGENTS.md

This repository is the dovindustries standards themselves, and it follows
them. The managed section below and `.dovindustries/` are this repo's own
synced copies: change `standards/` or `hooks/`, then run
`node scripts/cli.mjs .` to refresh them. The push check fails while they are
out of date.

<!-- dovindustries-standards:start -->
<!-- Managed by dovindustries-standards. Change the shared repo, not this section. -->

## dovindustries coding rules

These rules apply in every dovindustries project, to every person and every
agent working in it. The rest of this file and the project's own docs add to
them, and win where the two conflict.

The detailed checklists are in `.dovindustries/checklists/`. Review every diff
against the code smells, coding standard and testing checklists; open the
others when a change touches their area.

### Swappable boundaries

- Every outside service (auth, database, AI model, email, payments, storage)
  sits behind one folder. The rest of the code calls the app's own functions
  and types, never the vendor's SDK or objects directly.
- Swapping a provider must mean rewriting that one folder, not its callers.
- The boundary returns the app's own types. Add a field only when a caller
  needs it.
- Where the project lints, each boundary is enforced by a lint rule (see
  `.dovindustries/checklists/dovindustries-boundaries-guide.md`). A boundary
  that lives only in prose erodes.

### Vendor knowledge

- These rules hold only practice that lasts. They name no vendor on purpose:
  vendors change their products, and copied notes go stale.
- Before vendor-specific work (a framework, database, host, UI kit, AI API),
  get the current guidance from the vendor itself, in this order:
  1. The vendor's official agent skill, if the project has it installed.
  2. The vendor's official docs tool, if one is connected.
  3. The vendor's official docs.
- Use a skill only if the vendor publishes it from its own GitHub
  organization. A skill is instructions that run in your session; a
  third-party one is not the vendor's word.
- Never rely on memory or on notes copied from the vendor for versions, APIs,
  or settings. Say where the guidance came from.
- Vendors decide how their product is used. These rules decide the shape of
  our code: boundaries, size, tests. Where the two conflict, say so.
- Don't hardcode what a vendor controls: version numbers, "deprecated since"
  history, security patch versions, dates, labels like "new", quotas, limits,
  prices, model names. In code, keep such values in config. In docs and
  comments, state the lasting practice.
- Don't write links to vendor docs; links go stale. Say to find the vendor's
  official docs instead.

### Security

- No secrets in code, tests, fixtures, logs, commits or chat. Read them from
  the environment, and never print them.
- Treat everything from outside the process as untrusted: user input, request
  data, files, other services' responses. Validate it where it enters.
- Check authentication and authorization on the server, for every request that
  reads or changes data. Hiding a button is not access control.
- Use the least-privileged credential that works. Elevated credentials stay in
  server-only code.
- Before adding a dependency, confirm the exact package name is the real one,
  from the publisher you expect, and still maintained. Look-alike names are a
  known attack. Name each new dependency in the final report.

### Size and shape

- Files at most 400 lines, functions at most 75 lines, complexity at most 10,
  no `console.log` or `print()`. The shared lint enforces these where the
  project uses it. Split by responsibility, not by line count.
- No dead code, duplicated logic, vague names, circular imports, or
  abstractions nobody needs yet. Lint catches some of these; check the rest
  when you re-read the diff.
- Moving an import inside a function doesn't break a circle, it hides it. Move
  what both files need into a third one.

### Quality gate

- For non-trivial work, plan first: files, approach, verification, main risks.
- The first working version is not done. Re-read the diff and remove every
  known, avoidable smell. Name any smell you leave and why.
- Every project's gate has four checks: a format check, a type check (where
  the language has one), lint, and tests. In a JavaScript or TypeScript
  project they are the `format:check`, `typecheck`, `lint` and `test` scripts,
  and TypeScript's `strict` is on. In a Python project, Ruff covers format and
  lint, pyright or mypy covers types (mypy set to check functions without type
  hints too), and pytest runs the tests. The standards' `gate` refuses to run
  while one is missing.
- Every Python function outside the tests has type hints: real types, not
  `Any` to get past the check. The push check covers the files a change
  touches.
- New app code comes with a test that fails without it. The push check fails a
  change that adds 100 or more lines of app code and nothing to a test. Where a
  test could prove nothing, such as for code that only moved, say why in a
  `No-test: <reason>` line in the commit message, which skips it.
- Run the gate before saying you are done; the standards' `gate` command runs
  all four checks. Never claim a check passed unless you ran it and saw it
  pass.
- If the project's gate is missing a check, say so and offer to add it rather
  than silently skipping.
- Old code: files you touch must come out clean; the rest is fixed as touched.
- Never switch a check off to get a pass. A disable comment, type-check escape,
  skipped test or ignore marker needs its reason written next to it, and each
  one added goes in the final report. Lint enforces the reason; a skipped test
  without one fails, and a focused test (`.only`) always fails.
- Never skip the push check, with `--no-verify` or any other way. If you can't
  fix what it reports, stop and say so. A fresh clone has no push check until
  its packages are installed, so install them before you push.

### Small changes

- One change does one thing. Don't mix a refactor, a feature and a fix.
- Aim for under 400 changed lines, not counting lockfiles and generated files.
  Over 400, the push check fails without the architecture note (see the final
  report) in a commit message; over 1000, it fails even with it. Removed lines
  count a quarter, so deleting dead code is never blocked. Split bigger work
  into a series of changes that each leave the code working.
- A change that can't be split, such as a mechanical rename, takes a
  `Large-change: <reason>` line in its commit message, which skips both.

### Review standard

- Approve a change once it clearly improves the health of the code, even if
  it isn't perfect. Never approve one that makes the code worse.
- Review in this order: design, behavior, complexity, tests, naming,
  comments, then style. Read every line of code you are asked to review.
- Label minor points "Nit:" so they don't block. Explain the why of every
  comment.
- Review your own diff this way before calling work done. The detailed
  checklist is in the git workflow checklist's code review section.

### Verifying

- A check is worth only what its environment can reveal. Ask what would have to
  go wrong for it to fail, and whether this environment can produce that.
- Show every new check failing once before trusting it passing.
- Test what is actually served or run, not only the helper behind it.
- Drive anything that crosses a boundary end to end at least once.

### Final report

When finishing a change, report what changed, the checks run, and anything
skipped. For new features, new outside services, changed boundaries, or a
change over 400 lines, add an **architecture note**, a few plain lines each.
Put it in a commit message too, where the push check looks for it:

- **How it fits:** which major parts talk to each other.
- **Why this way:** the key decision, and what to edit if we swap it out.
- **What could go wrong:** the main risk.
- **How we know it works:** the specific check, test, or real run that proves
  it. Not "it should work."

<!-- dovindustries-standards:end -->
