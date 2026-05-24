import { describe, it, expect, beforeEach } from 'vitest';
import { createDb, heartbeatRuns, issues } from '@paperclipai/db';
import { heartbeatService } from '../services/heartbeat';

// This is a focused test that exercises evaluateQueuedRunStaleness behavior
// for recovery-scoped wakes vs immediate issue done state.

describe('heartbeat claim queued run recovery grace', () => {
  let db: ReturnType<typeof createDb>;
  beforeEach(async () => {
    db = await createDb();
    await db.delete(heartbeatRuns);
    await db.delete(issues);
  });

  it('protects recovery wake from immediate stale cancellation within grace window', async () => {
    const issueId = '3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30';
    const runId = 'test-run-recovery-1';
    const now = new Date();
    await db.insert(issues).values({ id: issueId, companyId: 'c1', status: 'done', updatedAt: now });
    await db.insert(heartbeatRuns).values({ id: runId, companyId: 'c1', agentId: 'a1', status: 'queued', contextSnapshot: JSON.stringify({ issueId, wakeReason: 'source_scoped_recovery_action', recoveryActionId: 'r1' }), createdAt: now });

    const svc = heartbeatService(db as any);
    const queued = await db.select().from(heartbeatRuns).where({ id: runId }).then(r => r[0]);
    const claimed = await (svc as any).claimQueuedRun(queued);
    expect(claimed).not.toBeNull();
    expect(claimed?.status).toBe('running');
  });

  it('still cancels recovery wake after grace window expires', async () => {
    const issueId = '3f5db36e-f1ab-4fdc-bcd7-4b3e3b64af30';
    const runId = 'test-run-recovery-2';
    const past = new Date(Date.now() - 31 * 60 * 1000); // 31 minutes ago
    await db.insert(issues).values({ id: issueId, companyId: 'c1', status: 'done', updatedAt: past });
    await db.insert(heartbeatRuns).values({ id: runId, companyId: 'c1', agentId: 'a1', status: 'queued', contextSnapshot: JSON.stringify({ issueId, wakeReason: 'source_scoped_recovery_action', recoveryActionId: 'r1' }), createdAt: past });

    const svc = heartbeatService(db as any);
    const queued = await db.select().from(heartbeatRuns).where({ id: runId }).then(r => r[0]);
    const claimed = await (svc as any).claimQueuedRun(queued);
    expect(claimed).toBeNull();
  });
});
