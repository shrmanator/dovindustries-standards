# Changelog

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
