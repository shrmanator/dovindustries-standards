/**
 * Which Python code must have type hints, shared by the write hook and the
 * `type-hints` command. Ruff has the rules, but the shared Ruff config leaves
 * them out: there they would cover old code nobody has touched.
 */

/** The arguments that make Ruff report missing type hints and nothing else. */
export const TYPE_HINT_ARGS = [
  "check",
  "--select",
  "ANN001,ANN002,ANN003,ANN201,ANN202,ANN204,ANN205,ANN206",
  "--config", // A function that returns nothing needn't say so.
  "lint.flake8-annotations.suppress-none-returning=true",
  "--force-exclude", // A file the project's config excludes stays excluded when named.
  "--output-format",
  "concise",
  "--quiet",
];

const TEST_FILE = /(^|[/\\])(tests?[/\\]|(test_[^/\\]*|[^/\\]*_test|conftest)\.py$)/;

/**
 * True for a test, which needs no type hints: its fixtures come without types.
 *
 * @param {string} path From the project's folder.
 */
export const isPythonTest = (path) => TEST_FILE.test(path);
