/**
 * semanticLearning 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shouldLearnSemanticPhrase } from './semanticLearning.js';

describe('shouldLearnSemanticPhrase', () => {
  it('L2 命中不学习', () => {
    assert.equal(
      shouldLearnSemanticPhrase({
        userId: 'u1',
        text: '肯德基100',
        categoryId: 'c1',
        categoryName: '晚餐',
        matchSource: 'semantic_embedding',
        trigger: 'llm',
      }),
      false
    );
  });

  it('Preview 确认学习', () => {
    assert.equal(
      shouldLearnSemanticPhrase({
        userId: 'u1',
        text: '汉堡王40',
        categoryId: 'c1',
        categoryName: '晚餐',
        trigger: 'preview_confirmed',
      }),
      true
    );
  });

  it('L3 llm 落库学习', () => {
    assert.equal(
      shouldLearnSemanticPhrase({
        userId: 'u1',
        text: '沙县小吃25',
        categoryId: 'c1',
        categoryName: '午餐',
        matchSource: 'llm',
        trigger: 'llm',
      }),
      true
    );
  });
});
