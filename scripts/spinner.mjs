/**
 * A spinner for work that takes real time, such as installing packages.
 *
 * It animates only for a person at a terminal. Programs, CI, files, and
 * screen readers (ACCESSIBLE=1) get one plain line instead, as the GitHub
 * CLI's accessibility work recommends. It writes to stderr, so stdout stays
 * clean for anything that reads it.
 */
import { styleText } from "node:util";

const FRAMES = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
const FRAME_MS = 80;
const CLEAR_LINE = "\r\u001b[2K";

/**
 * @param {{ isTTY?: boolean }} stream
 * @param {NodeJS.ProcessEnv} env
 */
const animates = (stream, env) => Boolean(stream.isTTY) && !env.ACCESSIBLE && !env.CI;

/**
 * Runs `work`, showing `label` while it runs.
 *
 * @template T
 * @param {string} label What is happening, such as "Installing prettier".
 * @param {() => Promise<T>} work
 * @param {{ stream?: { isTTY?: boolean, write: (text: string) => unknown },
 *   env?: NodeJS.ProcessEnv }} [options]
 * @returns {Promise<T>}
 */
export async function withSpinner(label, work, options = {}) {
  const { stream = process.stderr, env = process.env } = options;
  if (!animates(stream, env)) {
    stream.write(`${label}…\n`);
    return work();
  }
  let frame = 0;
  const draw = () => {
    const mark = styleText("magenta", FRAMES[frame++ % FRAMES.length], { validateStream: false });
    stream.write(`${CLEAR_LINE}${mark} ${label}`);
  };
  draw();
  const timer = setInterval(draw, FRAME_MS);
  try {
    return await work();
  } finally {
    clearInterval(timer);
    stream.write(CLEAR_LINE);
  }
}
