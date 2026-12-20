/**
 * What a push sends, as git's pre-push hook reads it on stdin, and whether
 * the checks, which run on the files checked out here, can vouch for it.
 */

/** git's id for "no commit": a deleted ref, or a branch new to the remote. */
const NO_COMMIT = /^0+$/;

/**
 * @typedef {{ localRef: string, localSha: string, remoteRef: string, remoteSha: string }} PushedRef
 */

/**
 * The refs a push sends: one "<local ref> <local sha> <remote ref> <remote
 * sha>" line each.
 *
 * @param {string} text
 * @returns {PushedRef[]}
 */
export function parsePushedRefs(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/))
    .filter((words) => words.length === 4)
    .map(([localRef, localSha, remoteRef, remoteSha]) => ({
      localRef,
      localSha,
      remoteRef,
      remoteSha,
    }));
}

/**
 * What the checks must do for this push: skip it (it sends no branch), refuse it
 * (it sends commits other than the one checked out, which the checks can't
 * see), or check HEAD, measuring new work from what the remote already has.
 *
 * @param {PushedRef[]} refs
 * @param {string} head The commit checked out here.
 * @returns {{ skip: string } | { blocked: string } | { pushedBefore: string | null }}
 */
export function pushPlan(refs, head) {
  // A tag names a commit already made; the branches carry the new work. What
  // it lands as on the remote decides, so a tag pushed onto a branch counts.
  const sent = refs.filter(
    ({ remoteRef, localSha }) => !remoteRef.startsWith("refs/tags/") && !NO_COMMIT.test(localSha),
  );
  if (!refs.length) return { skip: "dovindustries: nothing to push, so nothing to check." };
  if (!sent.length) {
    return {
      skip: "dovindustries: this push sends no branch, only deletions or tags, so there was nothing to check.",
    };
  }
  const other = sent.find(({ localSha }) => localSha !== head);
  if (other) {
    const name = other.localRef.replace(/^refs\/heads\//, "");
    return {
      blocked:
        `this pushes ${name}, but the checks run on the files checked out here, which are` +
        ` another commit. Check out ${name}, then push it from there.\n`,
    };
  }
  const before = sent[0]?.remoteSha;
  return { pushedBefore: before && !NO_COMMIT.test(before) ? before : null };
}
