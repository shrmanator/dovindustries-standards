/**
 * Stops a check being switched off without a reason anyone can see.
 *
 * Disable comments, type-check escapes and skipped tests are sometimes right,
 * but each one hides a problem from every later check. So each needs its
 * reason written next to it, where the reviewer reads it. Focused tests
 * (`.only`) are never right in committed code: they silently skip the rest.
 */

const ESLINT_DIRECTIVE = /^\s*eslint-disable(-next-line|-line)?(\s|$)/;
const TS_BANNED = /@ts-(ignore|nocheck)\b/;
const TS_EXPECT_ERROR = /@ts-expect-error\b(.*)$/s;
const TEST_FUNCTIONS = new Set(["describe", "it", "test", "suite", "context"]);
const MIN_REASON = 3;

/** @param {string} text */
const hasReason = (text) => text.replace(/^[\s:-]+/, "").trim().length >= MIN_REASON;

/**
 * Why a comment silences a check without saying why, or null.
 *
 * @param {string} text The comment's text, without its delimiters.
 */
export function silencingProblem(text) {
  if (ESLINT_DIRECTIVE.test(text)) {
    const [, reason = ""] = text.split(/\s--\s/, 2);
    return hasReason(reason) ? null : "Add the reason after ` -- ` on this disable comment.";
  }
  if (TS_BANNED.test(text)) {
    return "Use `@ts-expect-error` with a reason; it fails once the error is gone.";
  }
  const expected = TS_EXPECT_ERROR.exec(text);
  if (expected && !hasReason(expected[1])) {
    return "Add the reason after `@ts-expect-error`.";
  }
  return null;
}

/**
 * `describe.skip`, `test.only` and the like, as [function, modifier].
 *
 * @param {any} callee An ESTree call expression's callee.
 * @returns {[string, string] | null}
 */
function testModifier(callee) {
  if (callee.type !== "MemberExpression" || callee.object.type !== "Identifier") return null;
  const name = callee.object.name;
  const modifier = callee.property.name;
  if (!TEST_FUNCTIONS.has(name) || !["only", "skip", "todo"].includes(modifier)) return null;
  return [name, modifier];
}

/** @type {import("eslint").Rule.RuleModule} */
export const explainSilencedChecks = {
  meta: { type: "problem", schema: [] },
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          const message = silencingProblem(comment.value);
          if (message) context.report({ loc: /** @type {any} */ (comment.loc), message });
        }
      },
      CallExpression(node) {
        const found = testModifier(node.callee);
        if (!found) return;
        const [name, modifier] = found;
        if (modifier === "only") {
          context.report({ node, message: `Remove \`.only\`: it skips every other test.` });
        } else if (!sourceCode.getCommentsBefore(node).some((c) => hasReason(c.value))) {
          context.report({
            node,
            message: `Say why on a comment above \`${name}.${modifier}\`, or remove it.`,
          });
        }
      },
    };
  },
};
