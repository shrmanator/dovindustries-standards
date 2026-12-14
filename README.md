# dovindustries standards

Coding rules for AI agents.

A rule an agent is told to follow is probably followed. A rule a program
checks is known to be. So every rule a program can check is checked, on every
push:

- Files under 400 lines, functions under 75, complexity under 10.
- No `any`, no unused code, no circular imports.
- No silenced check without a written reason.
- Format, types, lint and tests pass.

What it can't check: naming, abstraction and design judgment. Those are
written down for agents and reviewers to apply.

## Start

```sh
npx github:shrmanator/dovindustries-standards#v0.8.2 setup
```

Sets up any JavaScript, TypeScript or Python project to follow the rules.

[The rules](standards/rules.md) · [Setup guide](docs/setup.md) ·
[Changelog](CHANGELOG.md)
