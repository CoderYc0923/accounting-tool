/**
 * messageIntent 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectMessageIntent, isRecordTransactionStatement } from './messageIntent.js';

describe('isRecordTransactionStatement', () => {
  it('昨天晚上花了50吃饭 → 记账', () => {
    assert.equal(isRecordTransactionStatement('昨天晚上花了50吃饭'), true);
  });

  it('昨天花了多少 → 非记账', () => {
    assert.equal(isRecordTransactionStatement('昨天花了多少'), false);
  });
});

describe('detectMessageIntent', () => {
  it('昨天晚上花了50吃饭 → record_transaction', () => {
    const r = detectMessageIntent('昨天晚上花了50吃饭');
    assert.equal(r.kind, 'record_transaction');
  });

  it('昨天消费多少 → spending_query', () => {
    const r = detectMessageIntent('昨天消费多少');
    assert.equal(r.kind, 'spending_query');
    assert.equal(r.spendingQuery?.relativePeriod, 'yesterday');
  });

  it('本月花了多少 → spending_query', () => {
    const r = detectMessageIntent('本月一共花了多少');
    assert.equal(r.kind, 'spending_query');
  });

  it('昨天发工资发了5000 → record_transaction', () => {
    const r = detectMessageIntent('昨天发工资发了5000');
    assert.equal(r.kind, 'record_transaction');
  });
});
