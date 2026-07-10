/**
 * spendingPeriod 单元测试 — 固定 now 避免时区/日期漂移
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  endDateExclusive,
  resolveSpendingPeriod,
} from './spendingPeriod.js';

/** 2026-07-09 周四（本地） */
const NOW = new Date(2026, 6, 9, 12, 0, 0);

describe('endDateExclusive', () => {
  it('inclusive 结束日 → 次日 00:00 上界', () => {
    assert.equal(endDateExclusive('2026-07-09'), '2026-07-10');
    assert.equal(endDateExclusive('2026-12-31'), '2027-01-01');
  });
});

describe('resolveSpendingPeriod — relativePeriod', () => {
  it('today', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'today' });
    assert.equal(r.start, '2026-07-09');
    assert.equal(r.endExclusive, '2026-07-10');
    assert.equal(r.label, '今天');
  });

  it('yesterday', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'yesterday' });
    assert.equal(r.start, '2026-07-08');
    assert.equal(r.endExclusive, '2026-07-09');
  });

  it('this_week（周一至今天）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'this_week' });
    assert.equal(r.start, '2026-07-06');
    assert.equal(r.endExclusive, '2026-07-10');
    assert.match(r.label, /本周\(2026-07-06~2026-07-09\)/);
  });

  it('last_week（上个自然周 Mon~Sun）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'last_week' });
    assert.equal(r.start, '2026-06-29');
    assert.equal(r.endExclusive, '2026-07-06');
    assert.match(r.label, /上周\(2026-06-29~2026-07-05\)/);
  });

  it('week_before_last', () => {
    const r = resolveSpendingPeriod({
      now: NOW,
      relativePeriod: 'week_before_last',
    });
    assert.equal(r.start, '2026-06-22');
    assert.equal(r.endExclusive, '2026-06-29');
  });

  it('last_7_days（含今天共 7 天）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'last_7_days' });
    assert.equal(r.start, '2026-07-03');
    assert.equal(r.endExclusive, '2026-07-10');
  });

  it('last_30_days', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'last_30_days' });
    assert.equal(r.start, '2026-06-10');
    assert.equal(r.endExclusive, '2026-07-10');
  });

  it('this_month（本月 1 日至今）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'this_month' });
    assert.equal(r.start, '2026-07-01');
    assert.equal(r.endExclusive, '2026-07-10');
    assert.equal(r.label, '2026-07(至今)');
  });

  it('last_month（整个上月）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'last_month' });
    assert.equal(r.start, '2026-06-01');
    assert.equal(r.endExclusive, '2026-07-01');
    assert.equal(r.label, '2026-06');
  });

  it('this_year（今年 1/1 至今）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'this_year' });
    assert.equal(r.start, '2026-01-01');
    assert.equal(r.endExclusive, '2026-07-10');
    assert.equal(r.label, '2026年(至今)');
  });

  it('last_year（去年整年）', () => {
    const r = resolveSpendingPeriod({ now: NOW, relativePeriod: 'last_year' });
    assert.equal(r.start, '2025-01-01');
    assert.equal(r.endExclusive, '2026-01-01');
    assert.equal(r.label, '2025年');
  });
});

describe('resolveSpendingPeriod — year / month / custom', () => {
  it('year 整年', () => {
    const r = resolveSpendingPeriod({ now: NOW, year: '2024' });
    assert.equal(r.start, '2024-01-01');
    assert.equal(r.endExclusive, '2025-01-01');
    assert.equal(r.label, '2024年');
  });

  it('month 历史整月', () => {
    const r = resolveSpendingPeriod({ now: NOW, month: '2025-06' });
    assert.equal(r.start, '2025-06-01');
    assert.equal(r.endExclusive, '2025-07-01');
    assert.equal(r.label, '2025-06');
  });

  it('month 当月 → 至今', () => {
    const r = resolveSpendingPeriod({ now: NOW, month: '2026-07' });
    assert.equal(r.start, '2026-07-01');
    assert.equal(r.endExclusive, '2026-07-10');
    assert.equal(r.label, '2026-07(至今)');
  });

  it('startDate + endDate 自定义区间', () => {
    const r = resolveSpendingPeriod({
      now: NOW,
      startDate: '2026-03-01',
      endDate: '2026-03-15',
    });
    assert.equal(r.start, '2026-03-01');
    assert.equal(r.endExclusive, '2026-03-16');
    assert.equal(r.label, '2026-03-01~2026-03-15');
  });

  it('默认无参数 → 本月至今', () => {
    const r = resolveSpendingPeriod({ now: NOW });
    assert.equal(r.start, '2026-07-01');
    assert.equal(r.endExclusive, '2026-07-10');
  });

  it('relativePeriod 优先于 month', () => {
    const r = resolveSpendingPeriod({
      now: NOW,
      relativePeriod: 'today',
      month: '2025-01',
    });
    assert.equal(r.start, '2026-07-09');
  });
});

describe('查账场景 — 用户话术 → relativePeriod → SQL 区间', () => {
  const cases: Array<{
    scenario: string;
    relativePeriod: import('./spendingPeriod.js').RelativePeriod;
    start: string;
    endExclusive: string;
  }> = [
    {
      scenario: '我这个月花了多少',
      relativePeriod: 'this_month',
      start: '2026-07-01',
      endExclusive: '2026-07-10',
    },
    {
      scenario: '前七天花了多少',
      relativePeriod: 'last_7_days',
      start: '2026-07-03',
      endExclusive: '2026-07-10',
    },
    {
      scenario: '上周花了多少',
      relativePeriod: 'last_week',
      start: '2026-06-29',
      endExclusive: '2026-07-06',
    },
    {
      scenario: '上上周花了多少',
      relativePeriod: 'week_before_last',
      start: '2026-06-22',
      endExclusive: '2026-06-29',
    },
    {
      scenario: '今年花了多少',
      relativePeriod: 'this_year',
      start: '2026-01-01',
      endExclusive: '2026-07-10',
    },
    {
      scenario: '去年一共花销',
      relativePeriod: 'last_year',
      start: '2025-01-01',
      endExclusive: '2026-01-01',
    },
  ];

  for (const c of cases) {
    it(c.scenario, () => {
      const r = resolveSpendingPeriod({ now: NOW, relativePeriod: c.relativePeriod });
      assert.equal(r.start, c.start);
      assert.equal(r.endExclusive, c.endExclusive);
    });
  }

  it('2024年（year 参数）', () => {
    const r = resolveSpendingPeriod({ now: NOW, year: '2024' });
    assert.equal(r.start, '2024-01-01');
    assert.equal(r.endExclusive, '2025-01-01');
  });
});

describe('resolveSpendingPeriod — 周日边界', () => {
  /** 2026-07-12 周日 */
  const sunday = new Date(2026, 6, 12, 12, 0, 0);

  it('周日 this_week 从当周周一开始', () => {
    const r = resolveSpendingPeriod({ now: sunday, relativePeriod: 'this_week' });
    assert.equal(r.start, '2026-07-06');
    assert.equal(r.endExclusive, '2026-07-13');
  });

  it('周日 last_week', () => {
    const r = resolveSpendingPeriod({ now: sunday, relativePeriod: 'last_week' });
    assert.equal(r.start, '2026-06-29');
    assert.equal(r.endExclusive, '2026-07-06');
  });
});
