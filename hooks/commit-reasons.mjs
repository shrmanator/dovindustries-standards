/**
 * The reasons commit messages give for a push to skip one of its checks, such
 * as `Large-change: <reason>`.
 */
import { git } from "./gate-config.mjs";

/**
 * The reason a commit in `from..to` gives after `marker`; null when none does.
 *
 * @param {string} projectDir
 * @param {string} marker
 * @param {string} from
 * @param {string} [to]
 */
function givenReason(projectDir, marker, from, to = "HEAD") {
  const log = git(projectDir, ["log", "--format=%B", `${from}..${to}`]);
  return log.stdout?.match(new RegExp(`^${marker}:[ \\t]*(\\S.*)$`, "m"))?.[1] ?? null;
}

/** @param {string} projectDir @param {string} older @param {string} newer */
const isAncestor = (projectDir, older, newer) =>
  git(projectDir, ["merge-base", "--is-ancestor", older, newer]).status === 0;

/**
 * Why a push skips a check, or what the check should compare with. A reason
 * covers the push that brings it: on later pushes of the branch, the new work
 * since the remote's copy is checked, so it can't excuse whatever comes after.
 *
 * @param {string} projectDir
 * @param {string} marker
 * @param {{ base: string, pushedBefore: string | null }} push Where the branch
 *   left the default branch, and its commit on the remote.
 * @returns {{ reason: string | null, base: string }}
 */
export function reasonToSkip(projectDir, marker, { base, pushedBefore }) {
  const since =
    pushedBefore &&
    isAncestor(projectDir, base, pushedBefore) &&
    isAncestor(projectDir, pushedBefore, "HEAD")
      ? pushedBefore
      : base;
  const reason = givenReason(projectDir, marker, since);
  const excusedBefore = !reason && since !== base && givenReason(projectDir, marker, base, since);
  return { reason, base: excusedBefore ? since : base };
}
