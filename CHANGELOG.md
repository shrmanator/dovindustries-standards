# Changelog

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
