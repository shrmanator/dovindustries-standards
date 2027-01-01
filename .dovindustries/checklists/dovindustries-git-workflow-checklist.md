# Git Workflow Checklist

**Timeless Principles for Version Control**

Git is a communication tool. Every commit, branch, and PR tells a story to your future self and your teammates.

**Write history as if someone will need to debug this at 3am.**

---

## 0) The Git Philosophy

### Core Principles

**Commits are Documentation**

- [ ] Each commit tells a **coherent story**
- [ ] Future readers can understand **why**, not just **what**
- [ ] History is **useful**, not just present

**Small and Focused**

- [ ] Commits are **atomic** — one logical change
- [ ] PRs are **reviewable** — not 50 files
- [ ] Changes are **reversible** — can undo one thing without another

**Communication First**

- [ ] Commit messages are for **humans**
- [ ] Branch names are **descriptive**
- [ ] PRs explain the **context**

### The 3am Test

> If someone needs to understand this change at 3am during an incident, will they be able to?

- [ ] Can they find the relevant commit?
- [ ] Can they understand what changed?
- [ ] Can they understand **why** it changed?
- [ ] Can they safely revert if needed?

---

## 1) Before You Commit

### Pre-Commit Checklist

- [ ] **Code compiles/runs** without errors
- [ ] **Tests pass** (all of them, not just new ones)
- [ ] **Linting passes** (no warnings ignored)
- [ ] **Types check** (if using TypeScript, etc.)
- [ ] **No debug code** (console.log, debugger, TODO/FIXME)
- [ ] **No sensitive data** (API keys, passwords, secrets)
- [ ] **No large files** (binaries, logs, data dumps)

### What to Commit

✅ **Do commit:**

- Source code
- Configuration files
- Documentation
- Tests
- Lock files (package-lock.json, yarn.lock)
- Migration files

❌ **Don't commit:**

- Dependencies (node_modules, vendor)
- Build artifacts (dist, build, .next)
- Environment files with secrets (.env.local)
- IDE settings (.idea, .vscode — unless team-shared)
- OS files (.DS_Store, Thumbs.db)
- Logs and temporary files
- Large binary files

### The .gitignore Check

- [ ] `.gitignore` covers all generated files
- [ ] Environment files with secrets are ignored
- [ ] Build directories are ignored
- [ ] OS/IDE specific files are ignored
- [ ] No sensitive files in git history (even if now ignored)

---

## 2) Commit Messages

### The Anatomy of a Good Commit Message

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Example:**

```
feat(auth): add password reset flow

Implement password reset functionality including:
- Reset request endpoint
- Email with reset link
- Token validation
- Password update endpoint

Tokens expire after 1 hour for security.

Closes #123
```

### The Subject Line

```
feat(auth): add password reset flow
^--^ ^--^  ^----------------------^
|    |     |
|    |     +-> Summary in present tense, no period
|    |
|    +-------> Scope: what area of the code
|
+------------> Type: feat, fix, docs, refactor, etc.
```

- [ ] **50 characters or less** (hard limit: 72)
- [ ] **Present tense** ("add" not "added")
- [ ] **Imperative mood** ("add" not "adds")
- [ ] **No period** at the end
- [ ] **Capitalized** (or lowercase, be consistent)
- [ ] **Meaningful** — what does this commit do?

### Commit Types (Conventional Commits)

| Type       | When to Use                             |
| ---------- | --------------------------------------- |
| `feat`     | New feature                             |
| `fix`      | Bug fix                                 |
| `docs`     | Documentation only                      |
| `style`    | Formatting, no code change              |
| `refactor` | Code change that neither fixes nor adds |
| `perf`     | Performance improvement                 |
| `test`     | Adding or fixing tests                  |
| `chore`    | Maintenance, deps, tooling              |
| `ci`       | CI/CD changes                           |
| `revert`   | Reverting a previous commit             |

### The Body (When Needed)

- [ ] **Blank line** between subject and body
- [ ] **Wrap at 72 characters**
- [ ] Explain **what and why**, not how (code shows how)
- [ ] Include **context** that isn't obvious
- [ ] Reference **issues, discussions, decisions**

**When to include a body:**

- Complex changes that need explanation
- Changes with non-obvious reasoning
- Breaking changes
- Changes that affect behavior

### The Footer

```
BREAKING CHANGE: API now requires authentication

Closes #123
Fixes #456
Refs #789
```

- [ ] **Breaking changes** are called out
- [ ] **Issue references** link to context
- [ ] **Co-authors** credited if pair programming

### Commit Message Anti-Patterns

| Bad              | Better                                   |
| ---------------- | ---------------------------------------- |
| `fix bug`        | `fix(cart): prevent negative quantities` |
| `WIP`            | Don't commit WIP, or squash before PR    |
| `asdfasdf`       | Write a real message                     |
| `changes`        | What changes? Be specific                |
| `update file.js` | What update? Why?                        |
| `PR feedback`    | Squash into original commit              |
| `final fix`      | Famous last words                        |
| `misc`           | There's no such thing as misc            |

---

## 3) Atomic Commits

### What is an Atomic Commit?

An atomic commit is:

- [ ] **One logical change** — Does one thing
- [ ] **Complete** — Doesn't leave code broken
- [ ] **Reversible** — Can be reverted independently
- [ ] **Self-contained** — Makes sense on its own

### Commit Granularity

**Too small:**

```
commit: add opening bracket
commit: add function name
commit: add closing bracket
```

**Too large:**

```
commit: implement entire feature with tests, docs, and migrations
(3000 lines changed, 50 files)
```

**Just right:**

```
commit: add User model and migration
commit: add user validation logic
commit: add user API endpoints
commit: add user API tests
```

### How to Think About It

Each commit should:

- [ ] **Build successfully** on its own
- [ ] **Pass tests** on its own
- [ ] Be **meaningful** in isolation
- [ ] Be **revertible** without breaking other things

### Separating Concerns

Separate these into different commits:

- [ ] **Refactoring** vs **new features**
- [ ] **Formatting** vs **logic changes**
- [ ] **Dependency updates** vs **code changes**
- [ ] **Bug fixes** vs **feature additions**
- [ ] **Migrations** vs **code that uses them**

```
# Bad: Mixed concerns
commit: add user feature and fix bug and update deps

# Good: Separated
commit: chore(deps): update lodash to 4.17.21
commit: fix(cart): handle empty cart edge case
commit: feat(users): add user registration
```

---

## 4) Staging and Reviewing

### Staging Strategically

```bash
# Stage specific files
git add file1.js file2.js

# Stage specific hunks (parts of files)
git add -p

# Stage all changes (use carefully)
git add .

# See what's staged
git diff --staged
```

- [ ] **Review before staging** — Know what you're adding
- [ ] **Stage related changes together** — One commit, one purpose
- [ ] **Use `git add -p`** — For surgical precision
- [ ] **Don't `git add .` blindly** — Easy to add junk

### Before Committing

```bash
# See what's staged
git diff --staged

# See status
git status

# See recent commits (to match message style)
git log --oneline -5
```

- [ ] **Review staged changes** — `git diff --staged`
- [ ] **Nothing extra included** — No debug code, no unrelated changes
- [ ] **Nothing missing** — All parts of the change included

### Interactive Staging (`git add -p`)

```bash
git add -p
# For each hunk:
# y - stage this hunk
# n - don't stage this hunk
# s - split into smaller hunks
# e - edit this hunk manually
# q - quit
```

Use this when:

- [ ] File has **multiple logical changes**
- [ ] Want to **leave some changes for next commit**
- [ ] Need to **separate concerns** in a modified file

---

## 5) Branches

### Branch Naming

```
<type>/<description>

feat/user-authentication
fix/cart-total-calculation
chore/update-dependencies
docs/api-documentation
refactor/payment-module
```

- [ ] **Lowercase** with hyphens
- [ ] **Descriptive** — What is this branch for?
- [ ] **Short but meaningful** — Not cryptic
- [ ] **Prefixed by type** — feat/, fix/, etc.
- [ ] **No special characters** — Except hyphen and slash

### Branch Naming Patterns

| Pattern                         | Example               |
| ------------------------------- | --------------------- |
| `type/description`              | `feat/user-auth`      |
| `type/issue-number-description` | `fix/123-cart-bug`    |
| `username/description`          | `john/experiment`     |
| `type/ticket-description`       | `feat/JIRA-123-login` |

### Branch Hygiene

- [ ] **Branch from latest main** — Start fresh
- [ ] **Keep branches short-lived** — Merge frequently
- [ ] **Delete after merging** — Don't accumulate dead branches
- [ ] **One branch per feature/fix** — Don't mix concerns
- [ ] **Rebase on main regularly** — For long-lived branches

### Branch Commands

```bash
# Create and switch to new branch
git checkout -b feat/new-feature

# Or with modern git
git switch -c feat/new-feature

# Switch branches
git checkout main
git switch main

# Delete local branch
git branch -d feat/merged-feature

# Delete remote branch
git push origin --delete feat/merged-feature

# See all branches
git branch -a

# See branches with last commit
git branch -v
```

---

## 6) Before You Push

### Pre-Push Checklist

- [ ] **All commits are atomic** — One logical change each
- [ ] **Commit messages are good** — Clear, conventional
- [ ] **No WIP commits** — Squash or amend
- [ ] **Tests pass locally** — Full suite
- [ ] **Branch is up to date** — Rebased on main
- [ ] **No merge conflicts** — Resolved cleanly
- [ ] **No sensitive data** — Double-check!

### Review Your Commits

```bash
# See commits to be pushed
git log origin/main..HEAD --oneline

# See changes to be pushed
git diff origin/main..HEAD

# See files changed
git diff origin/main..HEAD --name-only
```

- [ ] **Review the commit list** — All make sense?
- [ ] **Review the changes** — Anything unexpected?
- [ ] **Check for accidental files** — Anything that shouldn't be there?

### Cleaning Up Before Push

```bash
# Amend the last commit (message or content)
git commit --amend

# Interactive rebase to clean up commits
git rebase -i origin/main

# In the editor:
# pick   = keep commit
# reword = change message
# squash = combine with previous
# drop   = remove commit
```

- [ ] **Squash WIP commits** — Clean history
- [ ] **Reword bad messages** — Fix typos, improve clarity
- [ ] **Reorder if needed** — Logical sequence

---

## 7) Pull Requests

### PR Title and Description

**Title:**

```
feat(auth): add password reset flow
```

**Description template:**

```markdown
## Summary

Brief description of what this PR does.

## Changes

- Added password reset endpoint
- Added email template
- Added token validation

## Testing

- [ ] Unit tests added
- [ ] Manual testing completed

## Screenshots (if UI)

[image]

## Related

Closes #123
```

### PR Best Practices

- [ ] **Descriptive title** — Same format as commits
- [ ] **Summary explains context** — Why, not just what
- [ ] **Small and focused** — < 400 lines ideal, < 1000 max (the push check enforces the max, and wants an architecture note over 400; removed lines count a quarter)
- [ ] **Self-reviewed first** — Don't waste reviewer time
- [ ] **Tests included** — Don't merge untested code
- [ ] **Screenshots for UI** — Show what changed
- [ ] **Linked to issues** — Connect to context

### PR Size Guidelines

| Size | Lines    | Typical Review Time |
| ---- | -------- | ------------------- |
| XS   | < 50     | Minutes             |
| S    | 50-200   | 30 min              |
| M    | 200-400  | 1 hour              |
| L    | 400-1000 | Several hours       |
| XL   | > 1000   | Too big — split it  |

### When to Split PRs

- [ ] PR has **multiple unrelated changes**
- [ ] PR is **too big to review effectively**
- [ ] Changes can be **merged independently**
- [ ] **Refactoring** is mixed with **features**

**Example split:**

```
# Instead of one giant PR:
PR: Implement user system (2000 lines)

# Split into:
PR 1: Add User model and migration (200 lines)
PR 2: Add user validation (150 lines)
PR 3: Add user API endpoints (300 lines)
PR 4: Add user UI (400 lines)
```

---

## 8) Code Review

### The Standard

Approve a change once it **clearly improves the overall health of the code**,
even if it isn't perfect. There is no perfect code, only better code. Don't
hold a change back over polish; do hold it back if it makes the code worse.

- [ ] **Facts and data beat opinion** — a technical argument wins over a preference
- [ ] **The style guide is the authority on style** — anything it doesn't cover follows the author
- [ ] **Design follows principles, not taste** — if both ways are sound, the author's way stands
- [ ] **No change makes the code worse** — even one that adds a wanted feature

### What to Look At, in Order

1. **Design** — Does it belong here? Does it fit the rest of the system?
2. **Behavior** — Does it do what the author meant, for users and for callers? Edge cases, concurrency, failure.
3. **Complexity** — Could it be simpler? Would the next reader understand it quickly? Is anything built for a need that doesn't exist yet?
4. **Tests** — Are there tests that would fail if the code broke? Are they simple and correct?
5. **Naming** — Do names say what things are and do?
6. **Comments** — Do they explain why, not what?
7. **Style and consistency** — Does it follow the project's conventions?
8. **Docs** — Are READMEs and reference docs updated with the change?

- [ ] **Every line was read** — not skimmed, including tests and config
- [ ] **The change was seen in context** — the whole file, not only the diff
- [ ] **Something good was named** — say what was done well, not only what to fix

### As the Author

Before requesting review:

- [ ] **Self-review the diff** — Read it as a reviewer would
- [ ] **Tests pass** — Don't waste reviewer time on broken code
- [ ] **PR description is complete** — Context is provided
- [ ] **Commits are clean** — Squashed, good messages

During review:

- [ ] **Respond to all comments** — Even just "done"
- [ ] **Explain if you disagree** — Respectfully
- [ ] **Don't take feedback personally** — It's about the code
- [ ] **Ask clarifying questions** — If feedback is unclear

### As the Reviewer

- [ ] **Review promptly** — Don't block teammates
- [ ] **Be kind and constructive** — Critique code, not people
- [ ] **Explain why** — Not just "change this"
- [ ] **Distinguish nits from blockers** — "Nit: " prefix for minor stuff
- [ ] **Approve when ready** — Don't be a blocker unnecessarily

### Review Checklist

**Correctness:**

- [ ] Does it do what it's supposed to?
- [ ] Are edge cases handled?
- [ ] Are there potential bugs?

**Design:**

- [ ] Is it the right approach?
- [ ] Is it maintainable?
- [ ] Does it follow patterns in the codebase?

**Quality:**

- [ ] Is it readable?
- [ ] Is it tested?
- [ ] Is it documented (if needed)?

**Safety:**

- [ ] Any security concerns?
- [ ] Any performance concerns?
- [ ] Any backwards compatibility issues?

### Review Comments

**Good comments:**

```
This could cause a null pointer if user is undefined.
Consider: if (!user) return null;

Nit: This variable name could be clearer.
Suggestion: activeUserCount instead of count
```

**Bad comments:**

```
Wrong.

Why did you do it this way?

This is bad.
```

---

## 9) Merging

### Merge Strategies

**Merge commit (default):**

```bash
git merge feature-branch
# Creates a merge commit preserving all history
```

**Squash and merge:**

```bash
git merge --squash feature-branch
git commit -m "feat: add feature"
# Combines all commits into one
```

**Rebase and merge:**

```bash
git rebase main
git checkout main
git merge --ff-only feature-branch
# Linear history, no merge commits
```

### When to Use Each

| Strategy         | Use When                                     |
| ---------------- | -------------------------------------------- |
| **Merge commit** | Preserving full branch history matters       |
| **Squash merge** | Branch has messy commits, want clean history |
| **Rebase + FF**  | Want linear history, clean commits already   |

### Before Merging

- [ ] **Checks pass** — The push check passed
- [ ] **Approved by reviewer** — Required reviews complete
- [ ] **Conflicts resolved** — Up to date with target branch
- [ ] **No unaddressed comments** — All feedback handled
- [ ] **Branch is ready** — No WIP

### After Merging

- [ ] **Delete the branch** — Clean up
- [ ] **Verify deployment** — If auto-deploys
- [ ] **Close related issues** — If not automatic
- [ ] **Pull latest main** — Update your local

```bash
# Update local main after merge
git checkout main
git pull

# Delete local branch
git branch -d feat/merged-feature

# Prune deleted remote branches
git fetch --prune
```

---

## 10) Rebase vs Merge

### Rebase

```bash
# Rebase your branch onto latest main
git checkout feat/my-feature
git rebase main

# Interactive rebase to clean up commits
git rebase -i main
```

**Pros:**

- Clean, linear history
- Easier to bisect
- No merge commits cluttering history

**Cons:**

- Rewrites history (never rebase pushed commits)
- Can be complex with conflicts
- Loses branch topology

### Merge

```bash
git checkout main
git merge feat/my-feature
```

**Pros:**

- Preserves complete history
- Safe (doesn't rewrite)
- Shows when branches happened

**Cons:**

- Messy history with many merge commits
- Harder to read linear flow

### The Golden Rule

> **Never rebase commits that have been pushed and shared.**

Rebase rewrites history. If others have based work on your commits, rebasing will cause problems.

**Safe to rebase:**

- [ ] Local commits not yet pushed
- [ ] Your own feature branch no one else uses

**Never rebase:**

- [ ] Commits already pushed to shared branches
- [ ] Main/master branch
- [ ] Any branch others might have pulled

---

## 11) Fixing Mistakes

### Undo Last Commit (Keep Changes)

```bash
# Undo commit, keep changes staged
git reset --soft HEAD~1

# Undo commit, keep changes unstaged
git reset HEAD~1

# Undo commit, discard changes (DANGEROUS)
git reset --hard HEAD~1
```

### Amend Last Commit

```bash
# Change message
git commit --amend -m "new message"

# Add forgotten file to last commit
git add forgotten-file.js
git commit --amend --no-edit
```

### Revert a Commit (Safe for Pushed)

```bash
# Create new commit that undoes a previous commit
git revert abc123

# Revert without auto-commit
git revert -n abc123
```

### Fix a Pushed Mistake

```bash
# If you pushed something bad:

# Option 1: Revert (safe, creates new commit)
git revert abc123
git push

# Option 2: Force push (dangerous, rewrites history)
# Only if no one else has pulled!
git reset --hard abc123
git push --force-with-lease
```

### Remove Sensitive Data

If you committed secrets:

1. **Rotate the secrets immediately** — Assume they're compromised
2. Remove from history:
   ```bash
   # Using git-filter-repo (recommended)
   git filter-repo --sensitive-data-removal --invert-paths --path secrets.txt

   # Force push all refs (coordinate with team!)
   git push --force --mirror origin
   ```
3. **Invalidate caches** — GitHub caches, forks, etc.

---

## 12) Git Hygiene

### Regular Maintenance

```bash
# Prune deleted remote branches
git fetch --prune

# Clean up local branches
git branch --merged main | grep -v main | xargs git branch -d

# Garbage collection
git gc

# See repo size/stats
git count-objects -vH
```

### Keep Local Clean

- [ ] **Delete merged branches** — Don't accumulate
- [ ] **Pull regularly** — Stay up to date
- [ ] **Prune remote tracking** — Remove stale references
- [ ] **Stash or commit WIP** — Don't leave dirty state

### Useful Aliases

```bash
# Add to ~/.gitconfig

[alias]
  co = checkout
  br = branch
  ci = commit
  st = status
  lg = log --oneline --graph --decorate
  unstage = reset HEAD --
  last = log -1 HEAD
  branches = branch -a
  remotes = remote -v
  stashes = stash list
  amend = commit --amend --no-edit
  undo = reset --soft HEAD~1
  wip = commit -am "WIP"
  unwip = reset HEAD~1
```

---

## 13) Collaboration Patterns

### Working with Others

- [ ] **Communicate about force pushes** — Warn teammates
- [ ] **Don't rebase shared branches** — Causes problems
- [ ] **Pull before push** — Avoid rejected pushes
- [ ] **Review others' PRs promptly** — Don't block people
- [ ] **Keep PRs small** — Easier to review and merge

### Handling Conflicts

```bash
# During merge/rebase
# 1. Git marks conflicts in files
# 2. Edit files to resolve
# 3. Stage resolved files
git add resolved-file.js
# 4. Continue
git rebase --continue
# or
git merge --continue
```

**Conflict resolution tips:**

- [ ] **Understand both changes** — Don't just pick one blindly
- [ ] **Test after resolving** — Make sure it works
- [ ] **Ask if unsure** — Get original author's input
- [ ] **Keep both if needed** — Sometimes both changes are needed

### Communication

- [ ] **Link commits to issues** — "Fixes #123"
- [ ] **Mention people when needed** — "@username thoughts?"
- [ ] **Update PR description** — If scope changes
- [ ] **Comment on force pushes** — "Force pushed to fix X"

---

## Quick Reference: Daily Commands

### Starting Work

```bash
# Update main
git checkout main
git pull

# Start new branch
git checkout -b feat/new-feature
```

### During Work

```bash
# Check status
git status

# Stage changes
git add -p  # or git add <files>

# Commit
git commit -m "feat: add thing"

# Push (first time)
git push -u origin feat/new-feature

# Push (subsequent)
git push
```

### Finishing Up

```bash
# Update branch with latest main
git fetch origin
git rebase origin/main

# Push (may need force if rebased)
git push --force-with-lease

# Create PR (on GitHub/GitLab/etc.)

# After merge, clean up
git checkout main
git pull
git branch -d feat/new-feature
```

---

## Quick Reference: Common Mistakes

### Commit Mistakes

| Mistake                   | Fix                                          |
| ------------------------- | -------------------------------------------- |
| Committed wrong file      | `git reset HEAD~1` then re-commit            |
| Bad commit message        | `git commit --amend`                         |
| Committed to wrong branch | `git reset HEAD~1`, switch branch, re-commit |
| Committed secrets         | Rotate secrets, filter history, force push   |
| Too many small commits    | `git rebase -i` and squash                   |

### Push Mistakes

| Mistake                | Fix                                        |
| ---------------------- | ------------------------------------------ |
| Pushed to wrong branch | Revert or reset + force push (if safe)     |
| Pushed broken code     | Fix and push, or revert                    |
| Pushed sensitive data  | Rotate secrets immediately, filter history |

### Branch Mistakes

| Mistake                     | Fix                               |
| --------------------------- | --------------------------------- |
| Deleted branch accidentally | `git reflog` to find it, recreate |
| Wrong branch name           | `git branch -m old-name new-name` |
| Branched from wrong base    | Rebase onto correct base          |

### Merge Mistakes

| Mistake                      | Fix                                |
| ---------------------------- | ---------------------------------- |
| Merged wrong branch          | `git revert -m 1 <merge-commit>`   |
| Merge conflicts lost code    | Check reflog, may need to redo     |
| Squashed when shouldn't have | Can't undo easily, history is gone |

---

## The Quality Bar

Before every push, ask:

- [ ] Would I be **proud** of this commit history?
- [ ] Could someone **understand** these changes in 6 months?
- [ ] Are commits **atomic** and **meaningful**?
- [ ] Is the branch **clean** and **ready for review**?
- [ ] Have I **tested** everything?
- [ ] Is there **anything sensitive** in here?

---

## How to Use This Checklist

### For Daily Work

Internalize the pre-commit and pre-push checklists.

### For PR Authors

Use PR and commit message sections.

### For Reviewers

Use the code review section.

### For Fixing Mistakes

Reference the fixing mistakes section.

### For Team Standards

Adapt for your team's conventions.
