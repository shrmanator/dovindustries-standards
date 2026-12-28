import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { REPO_ROOT, tempDir, write } from "./helpers.mjs";

const run = promisify(execFile);

const NEEDS_ESLINT = { peerDependencies: { eslint: ">=9" } };
/** The packages npm finds, oldest version first, needing each other as the real ones do. */
const PACKAGES = {
  eslint: { "9.0.0": {} },
  "eslint-config-next": {
    "16.0.0": { ...NEEDS_ESLINT, dependencies: { "eslint-import-resolver-typescript": "^3.5.2" } },
  },
  "eslint-import-resolver-typescript": { "3.10.1": NEEDS_ESLINT, "4.0.0": NEEDS_ESLINT },
  "eslint-plugin-import-x": { "4.0.0": NEEDS_ESLINT },
  "typescript-eslint": { "8.0.0": NEEDS_ESLINT },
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
});
after(() => registry.close());

test("npm adds the standards to a project with Next.js's ESLint setup", async () => {
  // It brings an older import resolver than the newest, and npm refuses to
  // install over the version of even an optional peer dependency.
  const cwd = tempDir();
  const { port } = /** @type {import("node:net").AddressInfo} */ (registry.address());
  const env = {
    ...process.env,
    npm_config_registry: `http://127.0.0.1:${port}`,
    npm_config_cache: join(cwd, "cache"),
  };
  const install = (devDependencies) => {
    write(cwd, { "package.json": JSON.stringify({ devDependencies }) });
    const args = ["install", "--package-lock-only", "--install-links", "--no-audit"];
    return run("npm", args, { cwd, env, shell: process.platform === "win32" });
  };
  const project = { eslint: "^9", "eslint-config-next": "^16" };

  await install(project);
  await assert.doesNotReject(
    install({ ...project, "@dovindustries/standards": `file:${REPO_ROOT}` }),
  );
});
