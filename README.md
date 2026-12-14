# dovindustries standards

Coding rules for AI agents.

A rule an agent is told to follow is probably followed. A rule a program
checks is known to be. So every rule a program can check is checked, on every
push:

- Files under 400 lines, functions under 75, complexity under 10.
- No `any`, no unused code, no circular imports.
- No silenced check without a written reason.
- Format, types, lint and tests pass.

What it can't check: naming, abstraction and design. Those take judgment, so
they are written in the project's `AGENTS.md`, the file agents read before they
start, and left to review.

## Start

```sh
npx github:shrmanator/dovindustries-standards#v0.8.2 setup
```

Sets up any JavaScript, TypeScript or Python project: it writes the rules into
the project's `AGENTS.md`, which agents read before they start, and adds the
checks that run on every push.

[The rules](standards/rules.md) · [Setup guide](docs/setup.md) ·
[Changelog](CHANGELOG.md)
