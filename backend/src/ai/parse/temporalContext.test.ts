/**
 * temporalContext 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTemporalContext, extractDayPartFromText } from './temporalContext.js';
import { formatLocalDate } from '../../utils/spendingPeriod.js';

const NOON_TODAY = new Date(2026, 6, 9, 14, 0, 0);

describe('extractDayPartFromText', () => {
  it('晚上 → evening', () => {
    assert.equal(extractDayPartFromText('昨天晚上吃饭'), 'evening');
  });
  it('中午 → noon', () => {
    assert.equal(extractDayPartFromText('今天中午吃饭'), 'noon');
  });
});

describe('resolveTemporalContext', () => {
  it('昨天晚上 → 昨天日期 + evening 参考时刻', () => {
    const ctx = resolveTemporalContext('昨天晚上花了50吃饭', NOON_TODAY);
    const yesterday = formatLocalDate(new Date(2026, 6, 8, 12, 0, 0));
    assert.equal(ctx.transactionDate, yesterday);
    assert.equal(ctx.dayPart, 'evening');
    assert.equal(ctx.referenceTime.getHours(), 19);
  });

  it('无日期词 → 今天', () => {
    const ctx = resolveTemporalContext('花了30买咖啡', NOON_TODAY);
    assert.equal(ctx.transactionDate, '2026-07-09');
    assert.equal(ctx.dateSource, 'default_today');
  });

  it('昨天消费多少（查账句式无金额）→ 昨天', () => {
    const ctx = resolveTemporalContext('昨天消费多少', NOON_TODAY);
    assert.equal(ctx.transactionDate, formatLocalDate(new Date(2026, 6, 8, 12, 0, 0)));
  });
});
