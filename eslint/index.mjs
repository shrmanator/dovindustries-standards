/**
 * Shared ESLint rules for dovindustries TypeScript projects.
 *
 * A project spreads `thresholds` and `noSilencing` into its source-file config
 * and appends the blocks returned by `boundaries()`. Those need ESLint 9 and
 * nothing else. TypeScript projects also use `typescriptRules` and
 * `importCycles()`, which need plugins the project already registers.
 */
import { explainSilencedChecks } from "./silencing.mjs";

/**
 * Size and shape limits from the coding-standard checklist.
 *
 * @type {import("eslint").Linter.RulesRecord}
 */
export const thresholds = {
  "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
  "max-lines-per-function": ["error", { max: 75, skipBlankLines: true, skipComments: true }],
  complexity: ["error", 10],
  "no-console": ["error", { allow: ["warn", "error"] }],
};

/**
 * TypeScript rules: no `any`, and no unused code except names that start with
 * `_`. The project registers the `@typescript-eslint` plugin itself, through
 * typescript-eslint or a framework config that includes it.
 *
 * @type {import("eslint").Linter.RulesRecord}
 */
export const typescriptRules = {
  "@typescript-eslint/no-explicit-any": "error",
  "no-unused-vars": "off",
  "@typescript-eslint/no-unused-vars": [
    "error",
    {
      argsIgnorePattern: "^_",
      varsIgnorePattern: "^_",
      caughtErrorsIgnorePattern: "^_",
      ignoreRestSiblings: true,
    },
  ],
};

const TYPESCRIPT_FILES = [".ts", ".tsx", ".mts", ".cts"];

/**
 * No circular imports. `plugin` is the name the project registered its import
 * plugin under: "import-x" for eslint-plugin-import-x, "import" for
 * eslint-plugin-import. The project keeps its own resolver setting.
 *
 * The `parsers` setting matters: without it the import plugin cannot read the
 * TypeScript files an import points to, and the cycle check passes without
 * checking anything.
 *
 * @param {string} [plugin]
 * @returns {import("eslint").Linter.Config}
 */
export function importCycles(plugin = "import-x") {
  if (typeof plugin !== "string" || !plugin) {
    throw new Error('importCycles(): pass the import plugin\'s name, such as "import-x".');
  }
  return {
    settings: { [`${plugin}/parsers`]: { "@typescript-eslint/parser": TYPESCRIPT_FILES } },
    rules: { [`${plugin}/no-cycle`]: ["error", { maxDepth: 10 }] },
  };
}

/**
 * Every disable comment, type-check escape and skipped test needs a reason
 * next to it; disable comments that no longer do anything are errors.
 *
 * @type {import("eslint").Linter.Config}
 */
export const noSilencing = {
  plugins: { dovindustries: { rules: { "explain-silenced-checks": explainSilencedChecks } } },
  linterOptions: { reportUnusedDisableDirectives: "error" },
  rules: { "dovindustries/explain-silenced-checks": "error" },
};

const PLUGIN = "dovindustries-boundaries";
const MODULE_NODES = [
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ExportAllDeclaration",
  "ImportExpression",
  "CallExpression",
];

/**
 * True when `source` is one of `names` or a subpath of one (`name/...`).
 *
 * @param {string} source
 * @param {string[]} names
 */
function isRestricted(source, names) {
  return names.some((name) => source === name || source.startsWith(`${name}/`));
}

/**
 * The literal module specifier of an import, export, `import()` or `require()`.
 *
 * @param {any} node An ESTree module or call node.
 * @returns {string | null}
 */
function moduleSource(node) {
  const isRequire = node.type === "CallExpression" && node.callee.name === "require";
  const source = isRequire ? node.arguments[0] : node.source;
  return typeof source?.value === "string" ? source.value : null;
}

/**
 * One rule, registered once per boundary under the boundary's own name, so
 * boundaries never overwrite each other or the project's own rules.
 *
 * @type {import("eslint").Rule.RuleModule}
 */
const boundaryRule = {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: {
          imports: { type: "array", items: { type: "string" } },
          syntax: { type: "array", items: { type: "string" } },
          message: { type: "string" },
        },
        required: ["message"],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    /** @type {{ imports?: string[], syntax?: string[], message: string }} */
    const { imports = [], syntax = [], message } = context.options[0];
    /** @param {import("estree").Node} node */
    const report = (node) => context.report({ node, message });
    /** @param {import("estree").Node} node */
    const checkModule = (node) => {
      const source = moduleSource(node);
      if (source && isRestricted(source, imports)) report(node);
    };
    const moduleVisitors = imports.length ? MODULE_NODES.map((type) => [type, checkModule]) : [];
    const syntaxVisitors = syntax.map((selector) => [selector, report]);
    return Object.fromEntries([...moduleVisitors, ...syntaxVisitors]);
  },
};

/**
 * @typedef {object} Boundary
 * @property {string} name        Kebab-case label, e.g. "auth". Prefixes each error.
 * @property {string[]} files     Globs the boundary applies to (the app source).
 * @property {string[]} allowIn   Globs of the one place allowed to cross it.
 * @property {string[]} [imports] Package names only `allowIn` may import (subpaths included).
 * @property {string[]} [syntax]  AST selectors only `allowIn` may use.
 * @property {string} message     What to do instead, shown on every violation.
 */

/** @param {unknown} value */
const isGlobList = (value) =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string");

/**
 * Each check takes the raw, unvalidated boundary object.
 *
 * @type {Array<[(boundary: Record<string, any>) => boolean, string]>}
 */
const CHECKS = [
  [(b) => /^[a-z][a-z0-9-]*$/.test(b.name ?? ""), "`name` must be kebab-case"],
  [(b) => isGlobList(b.files), "`files` must be a non-empty array of globs"],
  [(b) => isGlobList(b.allowIn), "`allowIn` must be a non-empty array of globs"],
  [(b) => typeof b.message === "string", "`message` must be a string"],
  [(b) => isGlobList(b.imports) || isGlobList(b.syntax), "needs `imports` or `syntax`"],
];

/**
 * @param {unknown} boundary
 * @param {number} index
 */
function validate(boundary, index) {
  const raw = /** @type {Record<string, any>} */ (boundary ?? {});
  const problems = CHECKS.filter(([passes]) => !passes(raw)).map(([, text]) => text);
  if (problems.length) {
    const label = JSON.stringify(raw.name ?? `#${index}`);
    throw new Error(`boundaries(): boundary ${label}: ${problems.join("; ")}.`);
  }
}

/**
 * @param {unknown} list
 * @returns {asserts list is Boundary[]}
 */
function validateAll(list) {
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error("boundaries(): pass at least one boundary.");
  }
  list.forEach(validate);
  const names = list.map((boundary) => boundary.name);
  const duplicate = names.find((name, i) => names.indexOf(name) !== i);
  if (duplicate) throw new Error(`boundaries(): duplicate boundary name "${duplicate}".`);
}

/**
 * Builds the config blocks that enforce swappable boundaries: each boundary's
 * vendor may be reached only from its `allowIn` folder.
 *
 * @param {Boundary[]} list
 */
export function boundaries(list) {
  validateAll(list);
  const plugin = { rules: Object.fromEntries(list.map(({ name }) => [name, boundaryRule])) };
  return list.map(({ name, files, allowIn, imports, syntax, message }) => ({
    files,
    ignores: allowIn,
    plugins: { [PLUGIN]: plugin },
    rules: {
      [`${PLUGIN}/${name}`]: [
        "error",
        { imports, syntax, message: `${name} boundary: ${message}` },
      ],
    },
  }));
}
