/**
 * @typedef {{ status: number, stdout?: string, stderr?: string }} Outcome
 *   The exit status, and what to print.
 */

/**
 * A command that takes `--base <ref>`, and checks what changed since.
 *
 * @param {{ usage: string, run: (base: string) => Outcome }} command
 * @returns {(args: string[]) => Outcome}
 */
export function baseCommand({ usage, run }) {
  return (args) => {
    if (args[0] === "--help") return { status: 0, stdout: usage };
    if (args.length !== 2 || args[0] !== "--base" || args[1].startsWith("--")) {
      return { status: 1, stderr: `expected --base <ref>\n\n${usage}` };
    }
    return run(args[1]);
  };
}
