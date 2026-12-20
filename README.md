### dovindustries standards

A rule an agent is told to follow is probably followed. A rule a program
checks is known to be. So on every push, these standards ensure:

- Files under 400 lines, complexity under 10, and functions under 75 lines
  (50 statements in Python).
- No unused code; in TypeScript, no `any` and no circular imports.
- No silenced check without a written reason.
- Format, types, lint and tests pass.

What they can't check: naming, abstraction and design. Those take judgment, so
they are written in the project's `AGENTS.md`.

### Start

```sh
npx github:shrmanator/dovindustries-standards#v0.16.0 setup
```

Sets up any JavaScript, TypeScript or Python project: it writes the rules into
the project's `AGENTS.md`, which agents read before they start, and adds the
checks that run on every push.

To move a project to the newest release later:

```sh
npx dovindustries-standards update
```

[The rules](standards/rules.md) · [Setup guide](docs/setup.md) ·
[Changelog](CHANGELOG.md)
