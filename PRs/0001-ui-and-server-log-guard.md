Title: UI: avoid blind polling for cancelled runs; Server: return structured error when log missing

Summary

This patchset proposes two non-destructive changes: (1) UI side - stop polling run log endpoints for runs that are terminal and do not have a persisted logRef; (2) Server side - return a structured JSON error (with errorCode and reason) instead of a plain 404 when a run has no persisted logRef. The goal is to reduce 404 noise in monitoring, make client behavior explicit, and improve debuggability.

Files changed (local branch only)

- ui/src/components/transcript/useLiveRunTranscripts.ts (behavioral change)
- server/src/services/run-log-store.ts (structured error helper)
- server/src/routes/agents.ts (map run log absence to structured error)
- PRs/0001-ui-and-server-log-guard.md (this document)

Rationale

Observed issue: runs that finish in 'cancelled' state may have logRef==null. UI pollers repeatedly attempt to GET /heartbeat-runs/:id/log and receive 404, creating monitoring noise and confusing operators. Nginx and storage permissions were ruled out.

Goals

- Non-destructive: no rewrites or restores. Only client-side polling logic and server response semantics are adjusted.
- Minimal surface: single small client guard and a server mapping layer so existing integrations that expect 404 continue to work, but monitoring can be filtered on the new structured error code.

Design

UI change
- In useLiveRunTranscripts.readRunLog, skip polling for runs with terminal status and missing run.logRef. Mark the run as hydrated so components don't repeatedly try.

Server change
- When readLog is requested and run.logRef is null, return 404 with JSON body: { error: "Run log not found", errorCode: "run_log_absent", reason: "run finished without persisted log" }
- Keep existing notFound(HttpError(404, ...)) for actual missing files on disk; the new errorCode distinguishes the two cases.

Testing guidance

- Unit tests: add tests for UI hook behavior with runs having logRef null and terminal/cancelled states; add server route tests asserting structured error body.
- Manual smoke: run frontend against local server, create a run that is cancelled with no logRef, verify UI does not poll and server returns structured JSON.

Migration

- No migration required.

Notes

This patchset is staged in a local branch only. No remote push will be performed until Captain (제이 윤) approves and performs the remote push.
