# dovindustries standards

**Rules your coding agents read. Checks they can't skip.**

1. **Before it writes:** the rules, in `AGENTS.md`.
2. **As it writes:** each file is linted the moment it's saved.
3. **Before it pushes:** the full gate runs; a failure blocks the push.
4. **On the pull request:** CI runs the gate again.

## Start

```sh
npx github:shrmanator/dovindustries-standards#v0.6.1 setup
```

Adds the rules, hooks and checks to any JavaScript, TypeScript or Python
project. Safe to run again.

[The rules](standards/rules.md) · [Setup guide](docs/setup.md) ·
[Changelog](CHANGELOG.md)
