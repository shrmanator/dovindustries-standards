# Contributing

1. Edit the rule, checklist or config.
2. If a machine can check it, add or change the lint rule, with a test that
   fails without it.
3. Bump the version in `package.json` and the version in the README and `docs/setup.md`, and add
   an entry to `CHANGELOG.md`. The tests fail if the three disagree.
4. Run `node scripts/cli.mjs .` to refresh this repo's own copy of the
   standards (`AGENTS.md`, `.dovindustries/`, `.claude/`): the repo follows
   its own rules, and CI fails while the copy is out of date.
5. Run `node scripts/cli.mjs gate`: format check, type check, lint and tests.
6. Push to `master`. The push hook runs every check first, as in any project;
   then CI runs the same shared workflow projects use, and tags
   the new version `v<version>`.

Development needs Node 22 or later, and Ruff for the Python
tests.

## Publishing to npm

Each new version is published to npm by CI, after it is tagged, through
npm's trusted publishing: no token is stored anywhere. Setting that up takes
the owner a few minutes, once:

1. Create an npm account, and an organization named `dovindustries` with free
   public packages.
2. Publish the first version by hand, from a clean checkout of a tagged
   commit: `npm login`, then `npm publish`.
3. On the package's settings page on npmjs.com, add a trusted publisher:
   GitHub Actions, repository `shrmanator/dovindustries-standards`, workflow
   `dovindustries.yml`.

From then on, every version CI tags is published on its own. Find the current
steps in npm's own docs on trusted publishing.
