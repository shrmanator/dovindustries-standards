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

CI stages each new version on npm after tagging it, and the version goes
public once the owner approves it on npmjs.com, with two-factor login. That
is npm's staged publishing, with trusted publishing: no token is stored. The
owner sets it up once:

1. Create an npm account with two-factor login on, and an organization named
   `dovindustries` with free public packages.
2. Create a granular access token with "Read and write (stage only)" access
   to the `dovindustries` scope, without bypassing two-factor login, and with
   the shortest expiry. Save it in this repository's Actions secrets as
   `NPM_TOKEN`. The next push to `master` stages the first version.
3. Approve the staged version on npmjs.com, under Staged Packages.
4. In the package's settings on npmjs.com, add a trusted publisher: GitHub
   Actions, repository `shrmanator/dovindustries-standards`, workflow
   `dovindustries.yml`, allowed to stage only. Then delete the `NPM_TOKEN`
   secret and the token.

From then on, each new version is staged on its own, and the owner approves
it on npmjs.com. Find the current steps in npm's own docs on trusted and
staged publishing.
