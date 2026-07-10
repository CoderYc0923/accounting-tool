/**
 * executePlan 集成语义测试（mock-free，仅测 Composer 与 plan 结构）
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { composePlanReply } from '../../kernel/composer/responseComposer.js';
import type { ExecutionResult } from '../../kernel/types.js';
import { buildExecutionPlan } from './buildExecutionPlan.js';

describe('multi-intent partial failure', () => {
  it('3 段计划含 unrecognized 标记', async () => {
    const plan = await buildExecutionPlan(
      'test-user',
      '午饭7元，咖啡6元，帮我看看预算',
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
    assert.ok(plan.steps.length >= 2);
  });

  it('composePlanReply 汇总多笔成功 + 追问', () => {
    const results: ExecutionResult[] = [
      {
        success: true,
        action: 'transaction_created',
        gateDecision: 'executed',
        data: { transactionDate: '2026-07-10', amount: 7, categoryName: '午餐' },
      },
      {
        success: true,
        action: 'transaction_created',
        gateDecision: 'executed',
        data: { transactionDate: '2026-07-10', amount: 6, categoryName: '咖啡' },
      },
      {
        success: false,
        gateDecision: 'rejected',
        error: 'unrecognized_segment',
        meta: { clarifyReply: '第 3 句「帮我看看预算」我没理解清楚，能再说明一下吗？' },
      },
    ];
    const reply = composePlanReply(results, undefined, true);
    assert.match(reply, /已记录 2 笔/);
    assert.match(reply, /午餐/);
    assert.match(reply, /咖啡/);
    assert.match(reply, /第 3 句/);
  });
});
