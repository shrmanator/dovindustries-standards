# Runner experiments, 2026-12-16

These are opt-in comparisons, not new library commands or release checks.
Run from this repository with both Git revisions available, the default Git
hook location, a configured Git identity, Python 3.11+, Node and npm. The
installation comparison needs the public npm registry and `python3` with Ruff,
mypy and pytest. It uses temporary repositories (including paths with spaces),
local commits and the normal npm cache. Nothing is pushed.

```sh
python experiments/installation.py
python experiments/cleanup.py Cancellation.test_cancel_tree
python experiments/cleanup.py Cancellation.test_kill_hook_alone
```

The last command is a **red diagnostic**: it must fail if the tool continues
working. Run it separately so a failure is not mistaken for a broken install.
The harness cleans up its temporary projects. The simulated tools have their
own stop marker and lifetime limit.

## Distribution

Use the same published 0.14.0 CLI for both arms. The baseline uses the
published hook, with the package installed in the application for JS projects.
Python has no local npm install. The alternative uses a private directory
outside `.dovindustries` (sync owns that tree), with just an exact dependency
and npm lockfile tracked. A disposable copy of the hook looks there instead
and a launcher refuses a missing CLI. This is a discovery experiment, not an
implementation of `setup`. Both arms use sync and `git hook run pre-push`.

Windows, Node 24.6.0, npm 11.3.0, Python 3.13.7, Git 2.56.1:

| Project                              | Baseline offline | Isolated offline |
| ------------------------------------ | ---------------- | ---------------- |
| JavaScript, TypeScript, mixed        | Pass             | Pass             |
| Application in `frontend/`           | Pass             | Pass             |
| Python without application npm files | Blocked          | Pass             |

The hook runs with npm offline, an empty cache, an unreachable registry
and Git transports disabled. This is not an OS network sandbox. Every passing
layout also had to block a broken check. All isolated layouts had to refuse
a missing CLI and leave application manifests and dependencies untouched.
JS scripts record dispatch and order, not compiler correctness. Python runs
real tools. A clean Python clone needed both a tools install and Git hook
activation. Repeating sync left tracked files unchanged.

**Cost:** a second manifest and lockfile, a local install, and a discovery
change. Using npm's defaults in an empty project audited 87 packages, including
ESLint peers. With `--legacy-peer-deps` for the CLI-only prefix, npm audited
one. This flag ignores peer requirements: do not apply it to the application.
Projects importing the ESLint exports still need their application dependencies.
Do not migrate a working application install just to create a second copy.

The upgrade test installs 0.12.1, updates to 0.14.0, checks a deliberately
inconsistent manifest and restores the previous files from a warm cache.
It does not test a full managed-file downgrade. An early negative control
substituting a cached older artifact's valid integrity value did not reliably
make npm ci fail. The test now rejects that substitution against the reviewed
digest before use. Never treat a lockfile as its own source of trust.

Following npm's official `ci` and registry signature guidance, the harness
disables install scripts, checks the reviewed digest and runs `npm audit
signatures` before running the reference CLI. Separately, it checks the
registry's provenance statement against repository, commit and SHA-512,
including wrong values. These are separate reads: not proof that the exact
envelope parsed was the one npm verified. Trusted first install, installed
file tampering, other package managers and macOS remain unproven.

## Cancellation

The real hooks from `ab1d7ba` (published 0.14.0 source) and `f42c4a1`
(unreleased) launch a stand-in CLI, a shell and a tool writing a heartbeat.
On Windows and Ubuntu in WSL (Node 24.14.0), both revisions gave the same
result: force-killing the hook left the tool writing. Caller-directed
`taskkill /T /F` on Windows and process-group `SIGTERM` on Linux stopped
the writes. The test checks ongoing work, not just whether a PID exists.

This demonstrates a simple option for callers that control cancellation.
It does **not** solve arbitrary parent loss. No supervisor was installed.
The test does not cover macOS, terminal closure, resistant descendants or
prove that every process exited. Keep this separate from distribution.
