import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { install as setupInstall } from "../scripts/setup.mjs";
import { git, REPO_ROOT, runScript, tempDir, write } from "./helpers.mjs";

const run = promisify(execFile);

/** The major version of the Node in use, which its types are numbered after. */
const NODE = process.versions.node.split(".")[0];
const NEEDS_ESLINT = { peerDependencies: { eslint: ">=9" } };
const needsNodeTypes = (range) => ({
  peerDependencies: { "@types/node": range },
  peerDependenciesMeta: { "@types/node": { optional: true } },
});
/** The packages npm finds, oldest version first, needing each other as the real ones do. */
const PACKAGES = {
  "@types/node": { "20.0.0": {}, "22.0.0": {}, [`${NODE}.0.0`]: {}, "999.0.0": {} },
  eslint: { "9.0.0": {} },
  "eslint-config-next": {
    "16.0.0": { ...NEEDS_ESLINT, dependencies: { "eslint-import-resolver-typescript": "^3.5.2" } },
  },
  "eslint-import-resolver-typescript": { "3.10.1": NEEDS_ESLINT, "4.0.0": NEEDS_ESLINT },
  "eslint-plugin-import-x": { "4.0.0": NEEDS_ESLINT },
  "typescript-eslint": { "8.0.0": NEEDS_ESLINT },
  "tool-of-the-future": { "1.0.0": needsNodeTypes(">=999") },
  vitest: { "5.0.0": needsNodeTypes(">=22") },
};

/** What a registry answers for a package. */
function registryEntry(name) {
  const versions = Object.fromEntries(
    Object.entries(PACKAGES[name]).map(([version, needs]) => [
      version,
      { name, version, dist: { tarball: `http://127.0.0.1/${name}.tgz` }, ...needs },
    ]),
  );
  return { name, "dist-tags": { latest: Object.keys(versions).at(-1) }, versions };
}

const registry = createServer((request, response) => {
  const name = decodeURIComponent((request.url ?? "").slice(1));
  // npm asks for more than the packages, such as its own newest version.
  if (name in PACKAGES) response.end(JSON.stringify(registryEntry(name)));
  else response.writeHead(404).end();
});
before(async () => {
  registry.listen(0, "127.0.0.1");
  await once(registry, "listening");
  const { port } = /** @type {import("node:net").AddressInfo} */ (registry.address());
  process.env.npm_config_registry = `http://127.0.0.1:${port}`;
  process.env.npm_config_cache = tempDir();
});
after(() => registry.close());

test("npm adds the standards to a project with Next.js's ESLint setup", async () => {
  // It brings an older import resolver than the newest, and npm refuses to
  // install over the version of even an optional peer dependency.
  const cwd = tempDir();
  const install = (devDependencies) => {
    write(cwd, { "package.json": JSON.stringify({ devDependencies }) });
    const args = ["install", "--package-lock-only", "--install-links", "--no-audit"];
    return run("npm", args, { cwd, shell: process.platform === "win32" });
  };
  const project = { eslint: "^9", "eslint-config-next": "^16" };

  await install(project);
  await assert.doesNotReject(
    install({ ...project, "@dovindustries/standards": `file:${REPO_ROOT}` }),
  );
});

/** Has setup add `tool` to a project; returns its report and the project's package.json. */
async function add(tool, manifest) {
  const project = tempDir();
  write(project, { "package.json": JSON.stringify(manifest) });
  const command = ["npm", "install", "--package-lock-only", "--no-audit", "-D", tool];
  const report = await setupInstall(command, project);
  return { report, manifest: JSON.parse(readFileSync(join(project, "package.json"), "utf8")) };
}

test("setup moves Node types too old for a tool to the Node in use", async () => {
  // A new Next.js project can list old ones, and npm refuses to install over them.
  const { report, manifest } = await add("vitest", { devDependencies: { "@types/node": "^20" } });

  assert.match(report.done ?? `not installed: ${report.todo}`, /^Installed vitest, @types\/node@/);
  assert.deepEqual(manifest.devDependencies, { "@types/node": `^${NODE}.0.0`, vitest: "^5.0.0" });
});

test("setup keeps Node types that are new enough", async () => {
  const { report, manifest } = await add("vitest", { devDependencies: { "@types/node": "^22" } });

  assert.equal(report.done, "Installed vitest");
  assert.equal(manifest.devDependencies["@types/node"], "^22");
});

test("setup leaves Node types the app installs in production where they are", async () => {
  // Installed again as a dev dependency, they would be missing from its build.
  const before = { dependencies: { "@types/node": "^20" } };
  const { report, manifest } = await add("vitest", before);

  assert.match(report.todo ?? "", /^Install the tools: npm install /);
  assert.deepEqual(manifest, before);
});

test("setup tries only once more when the Node in use is too old as well", async () => {
  const before = { devDependencies: { "@types/node": "^20" } };
  const { report, manifest } = await add("tool-of-the-future", before);

  assert.match(
    report.todo ?? "",
    /^Install the tools: npm install .* @types\/node@\d+ \(it failed/,
  );
  assert.deepEqual(manifest, before);
});

test("installing packages in a fresh clone gives it its push check", async () => {
  const project = tempDir();
  git(project, "init", "-q", "-b", "main");
  const devDependencies = { "@dovindustries/standards": `file:${REPO_ROOT}` };
  write(project, { "package.json": JSON.stringify({ devDependencies }) });
  assert.equal(runScript("scripts/cli.mjs", [project]).status, 0);
  git(project, "add", "-A");
  git(project, "commit", "-qm", "start");

  /** Clones the project, installs its packages, and looks for the push check. */
  const installClone = async (...options) => {
    const clone = join(tempDir(), "clone");
    git(project, "clone", "-q", project, clone);
    const args = ["install", "--install-links", "--legacy-peer-deps", "--no-audit", ...options];
    await run("npm", args, { cwd: clone, shell: process.platform === "win32" });
    return existsSync(join(clone, ".git/hooks/pre-push"));
  };

  assert.equal(await installClone(), true);
  // A production install has no standards to run, and must succeed without.
  assert.equal(await installClone("--omit=dev"), false);
});
