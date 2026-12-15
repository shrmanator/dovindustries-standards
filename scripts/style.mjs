/**
 * How the command's own output looks to a person at a terminal. Node's
 * styleText leaves text plain when it goes to a program or a file, or when
 * NO_COLOR is set, so agents and CI read the same words without colour codes.
 */
import { styleText } from "node:util";

/**
 * @param {Parameters<typeof styleText>[0]} format
 * @param {string} text
 */
export const paint = (format, text) => styleText(format, text, { stream: process.stdout });

/** @param {string} text A line saying something was done. */
export const done = (text) => `${paint("green", "✓")} ${text}`;
