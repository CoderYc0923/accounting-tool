/**
 * writeActionGate 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRecordGate } from './writeActionGate.js';
import type { ParsedTransactionResult } from '../../parse/parsePipeline.js';

function mockParsed(overrides: Partial<ParsedTransactionResult>): ParsedTransactionResult {
  return {
    amount: 35,
    type: 'expense',
    categoryId: 'c1',
    categoryName: '午餐',
    note: 'test',
    transactionDate: '2026-07-09',
    matchSource: 'leaf_keyword',
    ...overrides,
  };
}

describe('evaluateRecordGate — 策略 B', () => {
  it('无金额 → slot_fill', () => {
    const r = evaluateRecordGate({ parsed: mockParsed({ amount: 0 }), confidence: 'high' });
    assert.equal(r.decision, 'slot_fill');
    assert.deepEqual(r.missing, ['amount']);
  });

  it('default_leaf → preview', () => {
    const r = evaluateRecordGate({
      parsed: mockParsed({ matchSource: 'default_leaf', categoryName: '日用品' }),
      confidence: 'high',
    });
    assert.equal(r.decision, 'preview');
    assert.ok(r.preview);
  });

  it('medium 置信 → preview', () => {
    const r = evaluateRecordGate({
      parsed: mockParsed({ matchSource: 'leaf_keyword' }),
      confidence: 'medium',
    });
    assert.equal(r.decision, 'preview');
  });

  it('高置信 leaf_keyword → executed', () => {
    const r = evaluateRecordGate({
      parsed: mockParsed({ matchSource: 'leaf_keyword' }),
      confidence: 'high',
    });
    assert.equal(r.decision, 'executed');
  });

  it('semantic_embedding 高置信 → executed', () => {
    const r = evaluateRecordGate({
      parsed: mockParsed({ matchSource: 'semantic_embedding', categoryName: '晚餐' }),
      confidence: 'high',
    });
    assert.equal(r.decision, 'executed');
  });

  it('forcePreview 强制 preview', () => {
    const r = evaluateRecordGate({
      parsed: mockParsed({ matchSource: 'leaf_keyword' }),
      confidence: 'high',
      forcePreview: true,
    });
    assert.equal(r.decision, 'preview');
  });
});
