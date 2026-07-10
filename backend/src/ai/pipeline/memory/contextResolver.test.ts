import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { resolveContextFields } from './contextResolver.js';
import { isTopicExpired } from './topicExpiry.js';
import type { LastTopic } from '../../kernel/types.js';

describe('contextResolver', () => {
  it('inherits period from lastTopic on follow-up', () => {
    const lastTopic: LastTopic = {
      intent: 'spending_analysis',
      relativePeriod: 'this_month',
      updatedAt: new Date().toISOString(),
    };
    const fields = resolveContextFields(
      '其中午餐罗列明细',
      { lastTopic },
      [],
      'ai_tab'
    );
    assert.equal(fields.isFollowUp, true);
    assert.equal(fields.topicExpired, false);
    assert.equal(fields.inheritedPeriod?.relativePeriod, 'this_month');
    assert.equal(fields.inheritedCategory, '午餐');
    assert.equal(fields.isAmbiguous, false);
  });

  it('marks ambiguous when topic expired with follow-up', () => {
    const lastTopic: LastTopic = {
      intent: 'spending_query',
      relativePeriod: 'this_month',
      updatedAt: new Date(Date.now() - 50 * 60_000).toISOString(),
    };
    assert.equal(isTopicExpired(lastTopic), true);
    const fields = resolveContextFields('其中午餐呢', { lastTopic }, [], 'ai_tab');
    assert.equal(fields.isAmbiguous, true);
    assert.equal(fields.topicExpired, true);
  });

  it('rebuilds lastTopic from recent user messages', () => {
    const messages = [
      new HumanMessage('本月具体消费分析'),
      new AIMessage('本月支出 1200 元'),
    ];
    const fields = resolveContextFields(
      '其中午餐罗列明细',
      {},
      messages,
      'ai_tab'
    );
    assert.match(fields.lastTopic?.intent ?? '', /spending/);
    assert.equal(fields.inheritedPeriod?.relativePeriod, 'this_month');
  });

  it('quick_ask does not inherit history', () => {
    const fields = resolveContextFields(
      '其中午餐呢',
      {
        lastTopic: {
          intent: 'spending_query',
          relativePeriod: 'this_month',
          updatedAt: new Date().toISOString(),
        },
      },
      [new HumanMessage('上月花了多少')],
      'quick_ask'
    );
    assert.equal(fields.isFollowUp, false);
    assert.equal(fields.lastTopic, undefined);
  });
});
