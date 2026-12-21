import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { newestRelease, updateTo } from "../scripts/update.mjs";
import { fakeCommand, git, tempDir, write } from "./helpers.mjs";

const SHA = "a".repeat(40);
const read = (dir, path) => readFileSync(join(dir, path), "utf8");

/**
 * A package manager that records what it was asked to install, then puts a
 * standards command in node_modules that records what it was asked to sync,
 * and exits with `syncExit`.
 *
 * @param {string} name
 * @param {number} exitCode
 * @param {number} syncExit
 */
const fakeInstaller = (name, exitCode = 0, syncExit = 0) =>
  fakeCommand(
    name,
    `import { mkdirSync, writeFileSync } from "node:fs";
writeFileSync("installed-with.txt", process.argv.slice(2).join(" "));
if (${exitCode}) { console.error("ERR_FETCH no such tag"); process.exit(${exitCode}); }
mkdirSync("node_modules/@dovindustries/standards/scripts", { recursive: true });
writeFileSync(
  "node_modules/@dovindustries/standards/scripts/cli.mjs",
  'import { writeFileSync } from "node:fs";\\nwriteFileSync("synced-with.txt", process.argv.slice(2).join(" "));\\nprocess.exit(${syncExit});\\n',
);
`,
  );

/**
 * Runs `run` with `env`'s PATH in front, as the commands update starts see it.
 *
 * @template T
 * @param {Record<string, string>} env
 * @param {() => Promise<T>} run
 */
async function withPath(env, run) {
  const [key, value] = Object.entries(env)[0];
  const before = process.env[key];
  process.env[key] = value;
  try {
    return await run();
  } finally {
    process.env[key] = before;
  }
}

describe("update: the newest release", () => {
  test("picks the newest version tag by number, and ignores other tags", () => {
    const listed = ["v0.9.2", "v0.15.0", "v0.14.1", "latest", "v1.0.0-beta"]
      .map((tag) => `${SHA}\trefs/tags/${tag}`)
      .join("\n");

    assert.equal(newestRelease(`${listed}\n`), "0.15.0");
    assert.equal(newestRelease(""), null);
  });
});

describe("update: installing a release", () => {
  test("installs the release with the project's package manager, then syncs from the new copy", async () => {
    const project = tempDir();
    write(project, { "package.json": "{}\n", "pnpm-lock.yaml": "" });

    const result = await withPath(fakeInstaller("pnpm"), () => updateTo("9.9.9", project));

    assert.equal(result.status, 0, result.message);
    assert.equal(
      read(project, "installed-with.txt"),
      "add -D github:shrmanator/dovindustries-standards#v9.9.9",
    );
    assert.equal(read(project, "synced-with.txt"), project);
  });

  test("says which release the project moved from", async () => {
    const project = tempDir();
    write(project, {
      "package.json": "{}\n",
      "node_modules/@dovindustries/standards/package.json": '{"version":"0.15.0"}',
    });

    const result = await withPath(fakeInstaller("npm"), () => updateTo("9.9.9", project));

    assert.equal(result.message, "Moved from v0.15.0 to v9.9.9, the newest release.");
  });

  test("fails, and says so, when syncing from the new copy fails", async () => {
    const project = tempDir();
    write(project, { "package.json": "{}\n" });

    const result = await withPath(fakeInstaller("npm", 0, 1), () => updateTo("9.9.9", project));

    assert.equal(result.status, 1);
    assert.equal(result.message, "installed v9.9.9, but syncing its files failed");
  });

  test("a project with no package.json installs with npm", async () => {
    const project = tempDir();
    write(project, { "pyproject.toml": "" });

    const result = await withPath(fakeInstaller("npm"), () => updateTo("9.9.9", project));

    assert.equal(result.status, 0, result.message);
    assert.equal(
      read(project, "installed-with.txt"),
      "install -D github:shrmanator/dovindustries-standards#v9.9.9",
    );
  });

  test("stops before syncing when the install fails, and says why", async () => {
    const project = tempDir();
    write(project, { "package.json": "{}\n" });

    const result = await withPath(fakeInstaller("npm", 1), () => updateTo("9.9.9", project));

    assert.equal(result.status, 1);
    assert.match(result.message, /ERR_FETCH no such tag/);
    assert.throws(() => read(project, "synced-with.txt"));
  });

  test("changes nothing while package.json has changes git has not committed", async () => {
    const project = tempDir();
    write(project, { "package.json": "{}\n" });
    git(project, "init", "-q");
    git(project, "add", "-A");
    git(project, "commit", "-qm", "start");
    write(project, { "package.json": '{ "name": "edited" }\n' });

    const result = await withPath(fakeInstaller("npm"), () => updateTo("9.9.9", project));

    assert.equal(result.status, 1);
    assert.match(result.message, /package\.json/);
    assert.throws(() => read(project, "installed-with.txt"));
  });
});

describe("update: where it installs", () => {
  test("installs in the app's folder that dovindustries.json names", async () => {
    const project = tempDir();
    write(project, {
      "dovindustries.json": '{"workingDirectory": "frontend"}',
      "frontend/package.json": "{}\n",
    });

    const result = await withPath(fakeInstaller("npm"), () => updateTo("9.9.9", project));

    assert.equal(result.status, 0, result.message);
    assert.match(read(project, "frontend/installed-with.txt"), /#v9\.9\.9$/);
    assert.equal(read(project, "synced-with.txt"), project);
  });

  test("never installs in a workingDirectory outside the repository", async () => {
    const outsideApp = tempDir();
    write(outsideApp, { "package.json": "{}\n" });
    const project = tempDir();
    write(project, {
      "package.json": "{}\n",
      "dovindustries.json": JSON.stringify({ workingDirectory: outsideApp }),
    });

    await withPath(fakeInstaller("npm"), () => updateTo("9.9.9", project));

    assert.ok(!existsSync(join(outsideApp, "installed-with.txt")), "installed outside");
  });
});
