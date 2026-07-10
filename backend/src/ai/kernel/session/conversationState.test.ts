/**
 * conversationState / T4 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPending,
  isPendingExpired,
  pruneExpiredPending,
  resetConversationStateStore,
} from './conversationState.js';

describe('pending T4', () => {
  it('createPending 含 expiresAt', () => {
    const now = new Date('2026-07-09T12:00:00');
    const p = createPending('transaction_created', { amount: 50 }, now);
    assert.equal(p.action, 'transaction_created');
    assert.ok(p.expiresAt > p.createdAt);
  });

  it('TTL 内未过期', () => {
    const now = new Date('2026-07-09T12:00:00');
    const p = createPending('transaction_created', { amount: 50 }, now);
    assert.equal(isPendingExpired(p, new Date('2026-07-09T12:30:00')), false);
  });

  it('TTL 外已过期', () => {
    const now = new Date('2026-07-09T12:00:00');
    const p = createPending('transaction_created', { amount: 50 }, now);
    assert.equal(isPendingExpired(p, new Date('2026-07-09T14:00:00')), true);
  });

  it('pruneExpiredPending 清理过期', () => {
    const now = new Date('2026-07-09T12:00:00');
    const p = createPending('transaction_created', { amount: 50 }, now);
    const pruned = pruneExpiredPending({ pending: p }, new Date('2026-07-09T14:00:00'));
    assert.equal(pruned.pending, undefined);
  });
});

describe('resetConversationStateStore', () => {
  it('可调用', () => {
    resetConversationStateStore();
    assert.ok(true);
  });
});
