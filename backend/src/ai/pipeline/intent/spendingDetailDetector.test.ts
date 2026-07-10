import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectSpendingDetailIntent,
  shouldSuppressRecord,
} from './detectors/spendingDetailDetector.js';
import { routeIntentWithContext } from './index.js';
import { resolveContextFields } from '../memory/contextResolver.js';
import type { ResolvedContext } from '../types.js';
import { HumanMessage, AIMessage } from '@langchain/core/messages';

function baseResolved(overrides: Partial<ResolvedContext> = {}): ResolvedContext {
  return {
    sessionId: 's1',
    entry: 'ai_tab',
    isFollowUp: true,
    isAmbiguous: false,
    topicExpired: false,
    recentMessages: [],
    lastTopic: {
      intent: 'spending_analysis',
      relativePeriod: 'this_month',
      updatedAt: new Date().toISOString(),
    },
    inheritedPeriod: { relativePeriod: 'this_month' },
    inheritedCategory: '午餐',
    ...overrides,
  };
}

describe('spendingDetailDetector', () => {
  it('routes lunch detail follow-up to spending_detail', () => {
    const intent = detectSpendingDetailIntent(
      '其中午餐里面帮我罗列一下明细',
      baseResolved()
    );
    assert.equal(intent?.kind, 'spending_detail');
    assert.equal(intent?.spendingDetail?.categoryName, '午餐');
    assert.equal(intent?.spendingDetail?.relativePeriod, 'this_month');
  });

  it('suppresses record for detail follow-up', () => {
    assert.equal(
      shouldSuppressRecord('其中午餐罗列明细', baseResolved()),
      true
    );
  });

  it('does not route record-like lunch without spending context', () => {
    const intent = detectSpendingDetailIntent('午餐 35', {
      ...baseResolved(),
      isFollowUp: false,
      lastTopic: undefined,
      inheritedPeriod: undefined,
      inheritedCategory: undefined,
    });
    assert.equal(intent, null);
  });

  it('integration: analysis follow-up routes to spending_detail not record', async () => {
    const messages = [
      new HumanMessage('本月具体消费分析'),
      new AIMessage('本月支出共 1200 元'),
    ];
    const fields = resolveContextFields('其中午餐里面帮我罗列一下明细', {}, messages, 'ai_tab');
    const resolved: ResolvedContext = {
      sessionId: 's1',
      entry: 'ai_tab',
      recentMessages: messages,
      ...fields,
    };
    const intent = await routeIntentWithContext(
      '其中午餐里面帮我罗列一下明细',
      {},
      resolved
    );
    assert.equal(intent.kind, 'spending_detail');
    assert.notEqual(intent.kind, 'record');
  });
});
