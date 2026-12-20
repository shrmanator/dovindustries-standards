# Contributing

The standards are proprietary (see `LICENSE`). To contribute, ask
dovindustries first.

1. Edit the rule, checklist or config.
2. If a machine can check it, add or change the lint rule, with a test that
   fails without it.
3. Bump the version in `package.json` and the version in the README and
   `docs/setup.md`, run `npm install --package-lock-only` so the lockfile
   agrees, and add an entry to `CHANGELOG.md`. The tests fail if they disagree.
4. Run `node scripts/cli.mjs .` to refresh this repo's own copy of the
   standards (`AGENTS.md`, `.dovindustries/`, `.claude/`): the repo follows
   its own rules, and `--check` fails while the copy is out of date.
5. Run `node scripts/cli.mjs gate`: format check, type check, lint and tests.
6. Push to `master`. The push hook runs every check first, as in any project.

Development needs Node 22.13 or later, and `python3` with Ruff for the
Python tests.

## Releasing

The standards are proprietary and never go to npm (see `LICENSE`). Projects
install a release straight from its tag on GitHub, so releasing is tagging:

```sh
git tag "v$(node -p 'require("./package.json").version')"
git push origin --tags
```
