/**
 * intentRouter 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { routeIntent, routeIntentRules } from './intentRouter.js';
import { createPending } from '../session/conversationState.js';

describe('routeIntentRules', () => {
  it('昨天发工资发了 5000 → record high', () => {
    const r = routeIntentRules('昨天发工资发了5000', {});
    assert.equal(r.kind, 'record');
    assert.equal(r.confidence, 'high');
  });

  it('昨天花了多少 → spending_query', () => {
    const r = routeIntentRules('昨天花了多少', {});
    assert.equal(r.kind, 'spending_query');
  });

  it('有 pending 时确认 → confirm_pending', () => {
    const state = {
      pending: createPending('transaction_created', { amount: 35, categoryName: '午餐' }),
    };
    const r = routeIntentRules('确认', state);
    assert.equal(r.kind, 'confirm_pending');
  });

  it('吃饭 35 → record（无动词时 medium）', () => {
    const r = routeIntentRules('吃饭35', {});
    assert.equal(r.kind, 'record');
    assert.equal(r.confidence, 'medium');
  });
});

describe('routeIntent async', () => {
  it('吃饭花了多少 → spending_query（规则或语义）', async () => {
    const r = await routeIntent('吃饭花了多少', {});
    assert.equal(r.kind, 'spending_query');
  });
});
