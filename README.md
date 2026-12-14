# dovindustries standards

**Rules your coding agents read. Checks they can't skip.**

Agents read the rules before they write. Every file is linted as it's saved,
the full gate runs before every push and blocks it on failure, and CI checks
the pull request.

## Start

```sh
npx github:shrmanator/dovindustries-standards#v0.6.1 setup
```

Adds the rules, hooks and checks to any JavaScript, TypeScript or Python
project. Safe to run again.

[The rules](standards/rules.md) · [Setup guide](docs/setup.md) ·
[Changelog](CHANGELOG.md)
