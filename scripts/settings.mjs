/**
 * Registers the lint-on-write hook in a project's `.claude/settings.json`,
 * keeping every other setting as it was.
 */
import { existsSync, readFileSync } from "node:fs";

/**
 * @typedef {{ type?: string, command?: string, timeout?: number }} Hook
 * @typedef {{ matcher?: string, hooks: Hook[] }} HookGroup
 * @typedef {{ hooks?: { PostToolUse?: HookGroup[], [event: string]: unknown },
 *   [key: string]: unknown }} Settings
 */

const HOOK_SCRIPT = ".dovindustries/hooks/lint-on-write.mjs";

/** Runs from the project root even after the agent changes directory. */
export const HOOK_GROUP = {
  matcher: "Edit|MultiEdit|Write",
  hooks: [
    {
      type: "command",
      command: `node "$CLAUDE_PROJECT_DIR/${HOOK_SCRIPT}"`,
      timeout: 60,
    },
  ],
};

/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Matches the current hook and the one older versions put in `.claude/hooks/`.
 *
 * @param {Hook} hook
 */
const isOurs = (hook) =>
  typeof hook?.command === "string" && /dovindustries[^"\s]*lint-on-write\.mjs/.test(hook.command);

/**
 * Why the settings can't be updated safely, or null when they can.
 *
 * @param {unknown} settings
 */
function shapeProblem(settings) {
  if (!isObject(settings)) return "it is not a JSON object";
  if (settings.hooks === undefined) return null;
  if (!isObject(settings.hooks)) return '"hooks" is not an object';
  const groups = settings.hooks.PostToolUse;
  if (groups === undefined) return null;
  if (!Array.isArray(groups)) return '"hooks.PostToolUse" is not a list';
  return groups.every(
    (/** @type {unknown} */ group) => isObject(group) && Array.isArray(group.hooks),
  )
    ? null
    : 'an entry in "hooks.PostToolUse" has no "hooks" list';
}

/**
 * Reads settings, or returns `{ error }` explaining why they can't be used.
 *
 * @param {string} path
 * @returns {{ settings: Settings, error?: undefined } | { error: string, settings?: undefined }}
 */
export function readSettings(path) {
  if (!existsSync(path)) return { settings: {} };
  let settings;
  try {
    settings = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    return { error: `cannot read ${path}: ${/** @type {Error} */ (error).message}` };
  }
  const problem = shapeProblem(settings);
  return problem ? { error: `cannot update ${path}: ${problem}` } : { settings };
}

/**
 * True when the current hook entry is registered exactly once.
 *
 * @param {Settings} settings
 */
export function hasCurrentHook(settings) {
  const groups = settings.hooks?.PostToolUse ?? [];
  const ours = groups.flatMap((group) => group.hooks.filter(isOurs).map(() => group));
  return ours.length === 1 && JSON.stringify(ours[0]) === JSON.stringify(HOOK_GROUP);
}

/**
 * Settings with any older entry for the hook replaced by the current one.
 *
 * @param {Settings} settings
 * @returns {Settings}
 */
export function withCurrentHook(settings) {
  const others = (settings.hooks?.PostToolUse ?? [])
    .map((group) => ({ ...group, hooks: group.hooks.filter((hook) => !isOurs(hook)) }))
    .filter((group) => group.hooks.length > 0);
  return { ...settings, hooks: { ...settings.hooks, PostToolUse: [...others, HOOK_GROUP] } };
}
