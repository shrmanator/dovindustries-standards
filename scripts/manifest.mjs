/** Finds and edits the package.json a project installs the standards from. */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { gateSettings } from "../hooks/gate-config.mjs";

/**
 * Where the project installs the standards: the app's folder, when
 * dovindustries.json names one that has a package.json, else the root.
 *
 * @param {string} projectDir
 */
export function installFolder(projectDir) {
  const settings = gateSettings(projectDir);
  const app =
    settings && !("error" in settings) ? resolve(projectDir, settings.folder) : projectDir;
  return existsSync(join(app, "package.json")) ? app : projectDir;
}

/**
 * A package.json's text with `scripts` in place of its own, indented as it was.
 *
 * @param {string} text
 * @param {Record<string, string>} scripts
 */
export function withScripts(text, scripts) {
  const indent = text.match(/^[ \t]+(?=")/m)?.[0] ?? "  ";
  return `${JSON.stringify({ ...JSON.parse(text), scripts }, null, indent)}\n`;
}
