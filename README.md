# dovindustries standards

**Rules your coding agents read. Checks they can't skip.**

Agents write code fast, and they forget. A rule written down gets skipped the
moment it's inconvenient; a check that fails doesn't. So everything a machine
can judge here is a check, and each check runs at the moment the problem is
cheapest to fix: while the agent is still holding the file.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/checkpoints-dark.svg">
  <img alt="Four checkpoints: the rules before an agent writes, a lint hook as it writes, the gate before it pushes, and CI on the pull request." src="docs/assets/checkpoints-light.svg" width="640">
</picture>

## See it work

A real push from a live project, blocked before it left the machine:

```console
$ git push -u origin feature
Push blocked: the gate failed.
Fix what it reports, then push again.

lib/hook-probe.ts
  1:21  error  Unexpected any. …
```

The agent reads that, fixes it, and pushes again. Nobody had to remember to
run anything, and no CI minutes were spent finding out.

## Start

In a new project or an existing one:

```sh
npx github:shrmanator/dovindustries-standards#v0.6.1 setup
```

It adds the rules, the hooks, the gate and the CI check. It never overwrites
anything you've written, and it ends with a short list of what's left, usually
"install these tools" and "write your first test". Run it again whenever you
like; the second run changes nothing.

Works with JavaScript, TypeScript and Python. Every agent reads the rules from
`AGENTS.md`; the hooks run in Claude Code, and CI backs up everything else.

## What it holds you to

- **Small pieces.** Files of at most 400 lines, functions of at most 75,
  complexity of at most 10. A change over 1000 lines fails, so big work lands
  as a series of small ones.
- **No silent escapes.** Every `@ts-expect-error`, `noqa` or skipped test
  carries its reason, or lint fails.
- **No loose types or dead code.** No `any`, no unused code, no import cycles.
- **Swappable boundaries.** Each outside service (auth, database, AI model,
  payments) lives behind one folder, and lint blocks calls to it from
  anywhere else. Swapping a provider means rewriting one folder.
- **Vendors speak for themselves.** No copied vendor docs and no hardcoded
  versions: agents get current guidance from the vendor's own skill or docs.
- **Proof over promises.** Every new check is shown failing once before it's
  trusted, and "it should work" is not a test result.

The full rules are in [`standards/rules.md`](standards/rules.md), with
checklists for reviews, tests and boundaries in
[`standards/checklists/`](standards/checklists/).

## Built to its own rules

This repository follows every rule it ships. Its own gate runs on every
change, on Linux and on Windows, and a version is tagged for projects to pin
only once both pass. Each rule has a test that fails without it.

## Read more

- [Setting up a project](docs/setup.md): what `setup` does, and each step by
  hand.
- [Changelog](CHANGELOG.md): what changed in each version.
- [Contributing](CONTRIBUTING.md): how to change a standard.
