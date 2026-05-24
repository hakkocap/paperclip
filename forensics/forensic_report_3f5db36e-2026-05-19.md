Forensic Report — Issue HAK-5 (3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30)
Date: 2026-05-19 (KST)
Prepared by: 써전 (Hermes — hermes-hive)

Summary (one-line surgical conclusion)
- queued run created for issue HAK-5 was cancelled because the issue reached a terminal status (done) after an automated recovery escalation and a manual close. The system's stale_queued_run_gate worked as designed; the root cause is a race between recovery/escalation flows and a later human status update.

Evidence collected (read-only queries / logs)
- heartbeat_runs for issue (query run on local DB):
  - id: c0069daa-5940-4a1b-9a16-a6e41ec059fd — status: succeeded — created_at: 2026-05-19 10:41:48+09 — finished_at: 2026-05-19 10:48:25+09 — wakeReason: issue_assigned — stopReason: completed
  - id: 84a81e83-bc48-4a70-8709-f07a2d9781b4 — status: succeeded — created_at: 2026-05-19 10:48:25+09 — finished_at: 2026-05-19 10:49:09+09 — wakeReason: issue_commented — stopReason: completed
  - id: 0d790a56-cd1f-4f30-8c71-5b4bd465569f — status: succeeded — created_at: 2026-05-19 10:49:09+09 — finished_at: 2026-05-19 10:49:30+09 — wakeReason: finish_successful_run_handoff — stopReason: completed
  - id: 1af01445-ef05-4a1d-be66-aad18a1198b3 — status: cancelled — created_at: 2026-05-19 10:49:49+09 — finished_at: 2026-05-19 12:16:01+09 — wakeReason: source_scoped_recovery_action — result_json.stopReason: issue_terminal_status (timeoutSource: stale_queued_run_gate)
  - DB query used: PSQL query against heartbeat_runs filtered by context_snapshot->>'issueId'. (PG host:127.0.0.1 port:54329; user: paperclip)

- activity_log / issue events:
  - activity_log id 4046220c-d6a4-414b-ba4f-06c7045e2230
    - action: issue.successful_run_handoff_escalated
    - created_at: 2026-05-19 10:49:49.883517+09
    - details: { source: "recovery.reconcile_successful_run_handoff_missing_state", previousStatus: "in_progress", status: "blocked", latestRunId: "0d790a56-cd1f-4f30-8c71-5b4bd465569f", recoveryActionId: "651bd945-e2b4-4816-ab4b-b4f2d86a172a" }
    - (DB query: activity_log WHERE entity_type='issue' AND entity_id=...)
  - activity_log id 08aae6bc-f569-4b02-8afc-af150d0107df
    - action: issue.updated (user: local-board)
    - created_at: 2026-05-19 11:15:34.045615+09
    - details: { status: "done", _previous: { status: "blocked" }, identifier: "HAK-5" }
    - (This is the explicit status change to done)

- Source code slices (read-only) used for logic mapping:
  - /home/hakkocap/paperclip/server/src/services/heartbeat.ts
    - claimQueuedRun and staleness checks including issue.status terminal check (lines around 6008–6078): the function returns stale=true with errorCode "issue_terminal_status" when issue.status === 'done' || 'cancelled' and no resumeIntent/wakeComment present.
    - cancelQueuedRunForStaleIssue implementation (lines ~6134–6179): sets run status cancelled, writes result_json.stopReason = staleness.errorCode and timeoutSource = "stale_queued_run_gate".
    - File read performed: heartbeat.ts (read offsets 6000..6200)

- Application log: /home/hakkocap/paperclip/logs/paperclip.out
  - Contains the textual run summaries and the same run IDs referenced above (excerpts were read). (read_file performed)

Chronology (strict, per-event with sources)
- 2026-05-19 10:41:48+09 — heartbeat run c0069daa created (wakeReason: issue_assigned) — source: heartbeat_runs row
- 2026-05-19 10:45:11.102+09 — c0069daa started (started_at) — source: heartbeat_runs
- 2026-05-19 10:48:25.266+09 — c0069daa finished succeeded (stopReason: completed)
- 2026-05-19 10:48:25.305+09 — heartbeat run 84a81e83 created (wakeReason: issue_commented)
- 2026-05-19 10:48:25.328+09 — 84a81e83 started
- 2026-05-19 10:49:09.744+09 — 84a81e83 finished succeeded (completed)
- 2026-05-19 10:49:09.801589+09 — heartbeat run 0d790a56 created (wakeReason: finish_successful_run_handoff)
- 2026-05-19 10:49:09.816+09 — 0d790a56 started
- 2026-05-19 10:49:30.464+09 — 0d790a56 finished succeeded (completed)
- 2026-05-19 10:49:49.883517+09 — activity_log: successful_run_handoff_escalated created (recovery.reconcile_successful_run_handoff_missing_state) — details mark issue status -> blocked, recoveryActionId: 651bd945-e2b4-4816-ab4b-b4f2d86a172a — source: activity_log row 4046220c
- 2026-05-19 10:49:49.901251+09 — heartbeat run 1af01445 created (wakeReason: source_scoped_recovery_action, context: recoveryActionId 651bd945..., strandedRunId 0d790a56) — this run is the recovery wake
- 2026-05-19 11:15:34.045615+09 — activity_log: issue.updated by user local-board -> status: done (previous: blocked) — activity_log id 08aae6bc
- 2026-05-19 12:16:01.816+09 — heartbeat run 1af01445 cancelled (result_json.stopReason: issue_terminal_status; timeoutSource: stale_queued_run_gate) — cancelQueuedRunForStaleIssue wrote the cancellation and cleared execution_run_id on the issues row

Key timing deltas (exact)
- time between 0d790a56 finish (10:49:30.464) and recovery escalation activity (10:49:49.883) = ~19.4 seconds
- time between recovery escalation (10:49:49.883) and manual closure to done (11:15:34.045) = 25 minutes 44.162s
- time between recovery-run creation 1af01445 (10:49:49.901) and its cancellation finalization (12:16:01.816) = 1 hour 26 minutes 11.915s
- time between issue updated -> done (11:15:34.045) and run cancellation finalization (12:16:01.816) = 1 hour 0 minutes 27.771s (cancellation finalized later, DB write happened when cancelQueuedRunForStaleIssue executed)

RCA (root cause analysis) — concise
- Immediate cause (what the system saw): claimQueuedRun's staleness check observed issue.status === 'done' when evaluating the queued run and returned stale with errorCode "issue_terminal_status"; cancelQueuedRunForStaleIssue then cancelled the queued run and set stopReason=issue_terminal_status. This is visible in heartbeat_runs.id=1af01445 result_json and in the code path in server/src/services/heartbeat.ts.

- Why did issue reach 'done' before the queued run started? Two contributing events:
  1) Automated recovery/escalation flow (successful_run_handoff_escalated) ran at 10:49:49 and marked the issue blocked and recorded a recoveryActionId (651bd945...). That wake also spawned heartbeat run 1af01445 (wakeReason source_scoped_recovery_action).
  2) A human/board user later updated the issue status to done at 11:15:34 (activity_log id 08aae6bc). This manual closure is the decisive action that made the queued run stale per the cancellation gate.

- Systemic paradox / why it looks surprising:
  - The recovery wake created a queued run (1af01445) precisely to reconcile a missing handoff state. Shortly after, a human closed the issue (done). The system's stale_queued_run_gate is intentionally conservative: it cancels queued runs when the issue is terminal (done/cancelled) unless resumeIntent or interaction wake is present. The gate therefore cancelled the queued run because the issue was legitimately closed. From the run's perspective it "never started"; from human process perspective the issue was resolved by manual action after recovery observed a successful run. There is no evidence the queued run itself caused the issue to be closed.

- Final attribution: No single code bug forced a false 'done' — the cancellation behaviour is by-design. The surprise is a race/coordination gap between automated recovery/escalation runs and manual operator actions.

Local patch diff summary (non-destructive proposal — do NOT apply without approval)
- Goal: reduce "surprising" queued-run cancellations by ensuring recovery-scoped runs get a short protected window and clearer audit trail before being cancelled by human closure.

Patch summary (conceptual):
- Add an exception in claimQueuedRun for runs with context.wakeReason === 'source_scoped_recovery_action' where the recoveryActionId is present: do not treat "done" as immediate stale if the issue's updated_at is within a short grace window (e.g., 30 minutes) AND there is evidence the update originated from the same recoveryAction or a system actor. Instead: set run status to 'scheduled_retry' or annotate result_json with 'cancelled_by_human_after_recovery' and keep a live audit event.

Suggested diff (high-level, not applied):
--- a/server/src/services/heartbeat.ts
+++ b/server/src/services/heartbeat.ts
@@
-    if (issue.status === "done" || issue.status === "cancelled") {
-      if (!resumeIntent && !wakeCommentId) {
-        return {
-          stale: true,
-          errorCode: "issue_terminal_status",
-          reason: `Cancelled because issue reached terminal status (${issue.status}) before the queued run could start`,
-          details: { issueId, currentStatus: issue.status },
-        };
-      }
-    }
+    if (issue.status === "done" || issue.status === "cancelled") {
+      // Protect recovery-scoped runs for a short grace window to avoid
+      // human/recovery race. If this wake was a recovery action, and the issue
+      // moved to terminal within graceWindowSecs and the actor is not a human,
+      // allow the run to proceed or re-arm as scheduled_retry. Otherwise cancel.
+      const isRecoveryWake = Boolean(context.recoveryActionId || context.wakeReason === 'source_scoped_recovery_action');
+      const graceWindowSecs = 30 * 60; // 30 minutes — tuneable
+      const issueClosedAt = new Date(issue.updatedAt || issue.completed_at || 0);
+      if (isRecoveryWake && (Date.now() - issueClosedAt.getTime()) <= graceWindowSecs * 1000) {
+        return { stale: false, note: 'protected_by_recovery_grace_window' };
+      }
+      if (!resumeIntent && !wakeCommentId) {
+        return {
+          stale: true,
+          errorCode: "issue_terminal_status",
+          reason: `Cancelled because issue reached terminal status (${issue.status}) before the queued run could start`,
+          details: { issueId, currentStatus: issue.status },
+        };
+      }
+    }

Rationale and risks:
- Rationale: gives recovery runs a chance to start/observe and reconciliate state when a human closure happens very shortly after recovery escalations.
- Risk: a protected window may allow runs to start for genuinely closed issues (wasteful work). Use short window (30m or less) and require recoveryActionId match or system actor marker to reduce noise.

Files referenced for patch context:
- /home/hakkocap/paperclip/server/src/services/heartbeat.ts (claimQueuedRun staleness logic, cancelQueuedRunForStaleIssue)

Actions taken and exact commands / queries executed (for reproducibility)
- read_file(/home/hakkocap/paperclip/logs/paperclip.out) — lines read and excerpts used
- search_files(patterns: '3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30', 'claimQueuedRun', 'activeRecoveryAction') — repository searches
- psql queries executed (local):
  - SELECT ... FROM heartbeat_runs WHERE (context_snapshot->>'issueId') = '3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30' ORDER BY created_at;
  - SELECT ... FROM activity_log WHERE entity_type='issue' AND entity_id='3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30' ORDER BY created_at;
  - SELECT ... FROM heartbeat_runs WHERE id='1af01445-ef05-4a1d-be66-aad18a1198b3';
  - (DB host: 127.0.0.1 port: 54329 user: paperclip — queries run locally)
- Code reads: /home/hakkocap/paperclip/server/src/services/heartbeat.ts (offsets shown in tool output)

Final recommendations (next steps, require CAPTAIN approval)
- Short-term (non-destructive):
  - Add a small instrumentation change to log the actor who set issue -> done (if not already) whenever a recovery-scoped run exists; this helps trace human vs system closure.
  - Add a dashboard/watch alert for "recovery run created -> issue closed within X minutes" to surface these races.
- Medium-term (code change, requires review):
  - Implement the recovery grace window variant for claimQueuedRun (as sketched above). Keep default conservative and make graceWindow a config parameter.
  - Add a test that simulates recovery wake + near-immediate human close to assert expected behaviour.

Files created locally
- /home/hakkocap/paperclip/forensics/forensic_report_3f5db36e-2026-05-19.md  (this file)

If you want, 캡틴, I will:
- (A) implement the small logging/instrumentation change now (read-only: no — this is a code change; require approval), or
- (B) prepare a PR draft containing the exact patch (local only, no push) for review, or
- (C) run additional targeted queries (e.g., list all runs by recoveryActionId) to expand the timeline.

지시 기다리겠습니다.
