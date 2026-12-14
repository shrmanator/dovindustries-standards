/**
 * Registers the standards' hooks in a project's `.claude/settings.json`,
 * keeping every other setting as it was: lint each file as it is written, and
 * run the gate before a push.
 */
import { existsSync, readFileSync } from "node:fs";

/**
 * @typedef {{ type?: string, command?: string, timeout?: number, if?: string,
 *   onFailure?: string }} Hook
 * @typedef {{ matcher?: string, hooks: Hook[] }} HookGroup
 * @typedef {{ hooks?: { [event: string]: HookGroup[] | undefined },
 *   [key: string]: unknown }} Settings
 * @typedef {{ event: string, script: string, group: HookGroup }} ManagedHook
 */

/**
 * @param {string} script
 * @returns {string} A command that runs from the project root even after the
 *   agent changes directory.
 */
const command = (script) => `node "$CLAUDE_PROJECT_DIR/.dovindustries/hooks/${script}"`;

/** @type {ManagedHook[]} */
export const MANAGED_HOOKS = [
  {
    event: "PostToolUse",
    script: "lint-on-write.mjs",
    group: {
      matcher: "Edit|MultiEdit|Write",
      hooks: [{ type: "command", command: command("lint-on-write.mjs"), timeout: 60 }],
    },
  },
  {
    event: "PreToolUse",
    script: "gate-before-push.mjs",
    group: {
      matcher: "Bash",
      hooks: [
        {
          type: "command",
          // Spares other commands the spawn; the script checks for a push itself.
          if: "Bash(git *)",
          command: command("gate-before-push.mjs"),
          // The whole gate can take minutes; a slow one must still block.
          timeout: 1800,
          // A crash or a timeout blocks the push, rather than letting it through.
          onFailure: "block",
        },
      ],
    },
  },
];

/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Matches the current entry for a script and any older one, such as those
 * older versions put in `.claude/hooks/`.
 *
 * @param {string} script
 * @returns {(hook: Hook) => boolean}
 */
const isOurs = (script) => (hook) =>
  typeof hook?.command === "string" &&
  hook.command.includes("dovindustries") &&
  hook.command.includes(script);

/**
 * Why the settings can't be updated safely, or null when they can.
 *
 * @param {unknown} settings
 */
function shapeProblem(settings) {
  if (!isObject(settings)) return "it is not a JSON object";
  if (settings.hooks === undefined) return null;
  if (!isObject(settings.hooks)) return '"hooks" is not an object';
  for (const { event } of MANAGED_HOOKS) {
    const groups = settings.hooks[event];
    if (groups === undefined) continue;
    if (!Array.isArray(groups)) return `"hooks.${event}" is not a list`;
    const valid = groups.every(
      (/** @type {unknown} */ group) => isObject(group) && Array.isArray(group.hooks),
    );
    if (!valid) return `an entry in "hooks.${event}" has no "hooks" list`;
  }
  return null;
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
 * True when each of the standards' hooks is registered exactly once, as current.
 *
 * @param {Settings} settings
 */
export function hasCurrentHooks(settings) {
  return MANAGED_HOOKS.every(({ event, script, group }) => {
    const groups = settings.hooks?.[event] ?? [];
    const ours = groups.flatMap((entry) => entry.hooks.filter(isOurs(script)).map(() => entry));
    return ours.length === 1 && JSON.stringify(ours[0]) === JSON.stringify(group);
  });
}

/**
 * Settings with any older entry for the standards' hooks replaced by the
 * current ones.
 *
 * @param {Settings} settings
 * @returns {Settings}
 */
export function withCurrentHooks(settings) {
  const hooks = { ...settings.hooks };
  for (const { event, script, group } of MANAGED_HOOKS) {
    const others = (hooks[event] ?? [])
      .map((entry) => ({ ...entry, hooks: entry.hooks.filter((hook) => !isOurs(script)(hook)) }))
      .filter((entry) => entry.hooks.length > 0);
    hooks[event] = [...others, group];
  }
  return { ...settings, hooks };
}
