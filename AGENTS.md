# Agent Workflow

## Bug Fix And Refactor Protocol

Always follow this workflow for bug fixes and refactors:

1. Reproduce or trace the failure before editing.
2. Identify the root cause and state the planned fix.
3. Apply the smallest code change that fixes the root cause.
4. Run QA checks that match the touched surface, at minimum typecheck/build for code changes.
5. Run a security check for input validation, secrets, SQL/query safety, and browser-exposed data.
6. Update `docs.md` with the bug/refactor summary, root cause, fix, QA, and security notes.
7. Keep unrelated local files out of commits.

## Local Command Notes

If `rtk` is available, prefix shell commands with `rtk`. If `rtk` is not installed
or not on `PATH`, use the normal command and keep output focused.
