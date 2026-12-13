---
name: dovindustries-coding-standards
description: dovindustries coding checklists and how to enforce a swappable boundary with lint. Use before planning or reviewing a code change, when adding an outside service (auth, database, AI, email, payments), or when a boundary lint rule fires.
---

# dovindustries coding standards

The rules are in the project's `AGENTS.md`, inside the dovindustries-standards
section. The checklists are plain files in `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/`, so
every agent and every person reads the same ones.

## Checklists

Review every diff against the first three. Open another checklist only when the
change touches that area.

- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-code-smells-checklist.md`: every change.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-coding-standard-checklist.md`: every change.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-testing-checklist.md`: every change with tests.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-boundaries-guide.md`: adding an outside service.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-feature-plan-checklist.md`: planning a feature.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-bug-fixing-checklist.md`: fixing a bug.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-git-workflow-checklist.md`: branches, commits, PRs.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-ux-ui-design-psychology-checklist.md`: UI behavior.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-satisfying-press-guide.md`: press and tap feedback.
- `${CLAUDE_PROJECT_DIR}/.dovindustries/checklists/dovindustries-github-readme-standards-checklist.md`: READMEs.

The checklists name no vendor. For vendor-specific work, follow "Vendor
knowledge" in the rules.
