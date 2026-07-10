/**
 * thresholds 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isConfidentSemanticScore } from './thresholds.js';

describe('isConfidentSemanticScore', () => {
  it('高分且分差足够 → true', () => {
    assert.equal(isConfidentSemanticScore(0.85, 0.7), true);
  });

  it('低于阈值 → false', () => {
    assert.equal(isConfidentSemanticScore(0.6, 0.5), false);
  });

  it('分差不足 → false', () => {
    assert.equal(isConfidentSemanticScore(0.75, 0.73), false);
  });
});
