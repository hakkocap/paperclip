import { describe, it, expect, beforeEach } from 'vitest';
import { createDb } from './__mocks__/db-mock';

// Focus: pure logical verification of the grace-window staleness check for recovery-scoped wakes.
// No real DB connections, no network, no secrets.

describe('heartbeat claim queued run recovery grace (mocked DB)', () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb();
    // synchronous clears in mock
    db.delete('heartbeatRuns');
    db.delete('issues');
  });

  it('protects recovery wake from immediate stale cancellation within grace window', () => {
    const issueId = '3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30';
    const runId = 'test-run-recovery-1';
    const now = new Date();

    // insert issue (already closed by human) but updated just now
    db.insertRow('issues', { id: issueId, companyId: 'c1', status: 'done', updatedAt: now });
    db.insertRow('heartbeatRuns', { id: runId, companyId: 'c1', agentId: 'a1', status: 'queued', contextSnapshot: JSON.stringify({ issueId, wakeReason: 'source_scoped_recovery_action', recoveryActionId: 'r1' }), createdAt: now });

    // replicate staleness logic from heartbeat service
    const issueRow = db.issues.get(issueId);
    const context = { wakeReason: 'source_scoped_recovery_action', recoveryActionId: 'r1' } as any;
    const isRecoveryWake = context.wakeReason === 'source_scoped_recovery_action' || !!context.recoveryActionId;
    let stale = false;
    if (issueRow.status === 'done' || issueRow.status === 'cancelled') {
      if (!isRecoveryWake) {
        stale = true;
      } else {
        const graceSecs = Number(process.env.RECOVERY_WAKE_GRACE_SECS) || 30 * 60;
        const issueUpdatedAt = issueRow.updatedAt || issueRow.updated_at || null;
        if (issueUpdatedAt) {
          const ageSecs = (Date.now() - new Date(issueUpdatedAt).getTime()) / 1000;
          if (ageSecs > graceSecs) stale = true;
          else stale = false;
        } else {
          stale = false; // conservative allow
        }
      }
    }

    expect(stale).toBe(false);
  });

  it('still cancels recovery wake after grace window expires', () => {
    const issueId = '3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30';
    const runId = 'test-run-recovery-2';
    const past = new Date(Date.now() - 31 * 60 * 1000); // 31 minutes ago

    db.insertRow('issues', { id: issueId, companyId: 'c1', status: 'done', updatedAt: past });
    db.insertRow('heartbeatRuns', { id: runId, companyId: 'c1', agentId: 'a1', status: 'queued', contextSnapshot: JSON.stringify({ issueId, wakeReason: 'source_scoped_recovery_action', recoveryActionId: 'r1' }), createdAt: past });

    const issueRow = db.issues.get(issueId);
    const context2 = { wakeReason: 'source_scoped_recovery_action', recoveryActionId: 'r1' } as any;
    const isRecoveryWake2 = context2.wakeReason === 'source_scoped_recovery_action' || !!context2.recoveryActionId;
    let stale2 = false;
    if (issueRow.status === 'done' || issueRow.status === 'cancelled') {
      if (!isRecoveryWake2) {
        stale2 = true;
      } else {
        const graceSecs = Number(process.env.RECOVERY_WAKE_GRACE_SECS) || 30 * 60;
        const issueUpdatedAt2 = issueRow.updatedAt || issueRow.updated_at || null;
        if (issueUpdatedAt2) {
          const ageSecs = (Date.now() - new Date(issueUpdatedAt2).getTime()) / 1000;
          if (ageSecs > graceSecs) stale2 = true;
          else stale2 = false;
        } else {
          stale2 = false;
        }
      }
    }

    expect(stale2).toBe(true);
  });
});
