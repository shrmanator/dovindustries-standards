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

/**
 * The bear in purple, followed by a blank line, for a person at a terminal;
 * "" for a program, a file or CI, which only need the words.
 *
 * @param {{ isTTY?: boolean }} stream Where the output goes.
 */
export const bear = (stream) => (stream.isTTY ? `${paint("magenta", BEAR.slice(1))}\n\n` : "");
