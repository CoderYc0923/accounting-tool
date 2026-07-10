/**
 * buildExecutionPlan 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildExecutionPlan } from './buildExecutionPlan.js';

describe('buildExecutionPlan', () => {
  it('两笔记账 → multi rule', async () => {
    const plan = await buildExecutionPlan(
      'test-user',
      '今天中午花了7元吃饭，下午喝了杯咖啡花了6块',
      {},
      {
        sessionId: 's1',
        entry: 'quick_ask',
        isFollowUp: false,
        isAmbiguous: false,
        topicExpired: false,
        recentMessages: [],
      }
    );
    assert.equal(plan.mode, 'multi');
    assert.equal(plan.plannerSource, 'rule');
    assert.ok(plan.steps.length >= 2);
    assert.equal(plan.steps[0].intent.kind, 'record');
    assert.equal(plan.steps[1].intent.kind, 'record');
    assert.match(plan.steps[1].sourceText, /下午.*咖啡/);
  });

  it('记账+查账 → multi rule', async () => {
    const plan = await buildExecutionPlan(
      'test-user',
      '昨天午饭35，本月花了多少',
      {},
      {
        sessionId: 's1',
        entry: 'ai_tab',
        isFollowUp: false,
        isAmbiguous: false,
        topicExpired: false,
        recentMessages: [],
      }
    );
    assert.equal(plan.mode, 'multi');
    assert.ok(plan.steps.length >= 2);
    const kinds = plan.steps.map((s) => s.intent.kind);
    assert.ok(kinds.includes('record'));
    assert.ok(kinds.includes('spending_query'));
  });

  it('单笔记账 → single', async () => {
    const plan = await buildExecutionPlan(
      'test-user',
      '今天奶茶花了7元',
      {},
      {
        sessionId: 's1',
        entry: 'quick_ask',
        isFollowUp: false,
        isAmbiguous: false,
        topicExpired: false,
        recentMessages: [],
      }
    );
    assert.equal(plan.mode, 'single');
    assert.equal(plan.steps.length, 1);
    assert.equal(plan.steps[0].intent.kind, 'record');
  });

  it('双日期合并句 → multi rule 两笔记账', async () => {
    const plan = await buildExecutionPlan(
      'test-user',
      '昨天和今天都喝了下午茶都花了30',
      {},
      {
        sessionId: 's1',
        entry: 'quick_ask',
        isFollowUp: false,
        isAmbiguous: false,
        topicExpired: false,
        recentMessages: [],
      }
    );
    assert.equal(plan.mode, 'multi');
    assert.equal(plan.plannerSource, 'rule');
    assert.equal(plan.steps.length, 2);
    assert.equal(plan.steps[0].intent.kind, 'record');
    assert.equal(plan.steps[1].intent.kind, 'record');
    assert.match(plan.steps[0].sourceText, /^昨天/);
    assert.match(plan.steps[1].sourceText, /^今天/);
  });
});
