/**
 * The dovindustries bear, drawn small, for the top of `setup` when a person
 * runs it at a terminal: the dovindustries bear drawing at half size, with
 * the gaps between its legs kept.
 */
import { paint } from "./style.mjs";

const BEAR = `
                  ########
               ##############
              ################
      ##########################
   ###############################
 #################################
################################
############################
############################
###########################
############################
############################
#########     ######## #####
####### ###### ####### #####
#######  #####   ######  ####`;

/** Pink through purple and blue to teal: terminal colours every terminal has. */
const SHEEN = /** @type {const} */ ([
  "magentaBright",
  "magenta",
  "blueBright",
  "blue",
  "cyan",
  "cyanBright",
]);

/**
 * The bear with an iridescent sheen: the colour shifts along diagonal bands,
 * like light across a shell.
 */
function iridescent() {
  const lines = BEAR.slice(1).split("\n");
  const span = Math.max(...lines.map((line) => line.length)) + 2 * lines.length;
  return lines
    .map((line, y) =>
      [...line]
        .map((char, x) =>
          char === " " ? char : paint(SHEEN[Math.floor(((x + 2 * y) / span) * SHEEN.length)], char),
        )
        .join(""),
    )
    .join("\n");
}

/**
 * The bear, followed by a blank line, for a person at a terminal; "" for a
 * program, a file or CI, which only need the words.
 *
 * @param {{ isTTY?: boolean }} stream Where the output goes.
 */
export const bear = (stream) => (stream.isTTY ? `${iridescent()}\n\n` : "");
