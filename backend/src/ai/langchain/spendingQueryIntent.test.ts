/**
 * spendingQueryIntent 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectSpendingQueryIntent } from './spendingQueryIntent.js';

describe('detectSpendingQueryIntent', () => {
  it('本月总支出', () => {
    const r = detectSpendingQueryIntent('这个月我花了多少了');
    assert.ok(r);
    assert.equal(r!.relativePeriod, 'this_month');
    assert.equal(r!.type, 'expense');
  });

  it('本月 — 另一种说法', () => {
    const r = detectSpendingQueryIntent('本月一共花了多少');
    assert.equal(r?.relativePeriod, 'this_month');
  });

  it('上月支出', () => {
    const r = detectSpendingQueryIntent('上个月我支出多少');
    assert.equal(r?.relativePeriod, 'last_month');
  });

  it('上周', () => {
    const r = detectSpendingQueryIntent('上周花了多少钱');
    assert.equal(r?.relativePeriod, 'last_week');
  });

  it('近7天', () => {
    const r = detectSpendingQueryIntent('最近7天消费多少');
    assert.equal(r?.relativePeriod, 'last_7_days');
  });

  it('今年', () => {
    const r = detectSpendingQueryIntent('今年总共用了多少');
    assert.equal(r?.relativePeriod, 'this_year');
  });

  it('去年', () => {
    const r = detectSpendingQueryIntent('去年支出总计');
    assert.equal(r?.relativePeriod, 'last_year');
  });

  it('今天', () => {
    const r = detectSpendingQueryIntent('今天花了多少');
    assert.equal(r?.relativePeriod, 'today');
  });

  it('昨天', () => {
    const r = detectSpendingQueryIntent('昨天消费多少');
    assert.equal(r?.relativePeriod, 'yesterday');
  });

  it('本周', () => {
    const r = detectSpendingQueryIntent('这周支出多少');
    assert.equal(r?.relativePeriod, 'this_week');
  });

  it('近30天', () => {
    const r = detectSpendingQueryIntent('近30天一共多少');
    assert.equal(r?.relativePeriod, 'last_30_days');
  });

  it('指定月份 YYYY年M月', () => {
    const r = detectSpendingQueryIntent('2025年6月花了多少');
    assert.equal(r?.month, '2025-06');
  });

  it('指定年份', () => {
    const r = detectSpendingQueryIntent('2024年总共支出多少');
    assert.equal(r?.year, '2024');
  });

  it('收入意图', () => {
    const r = detectSpendingQueryIntent('本月收入多少');
    assert.equal(r?.type, 'income');
    assert.equal(r?.relativePeriod, 'this_month');
  });

  it('无时间默认本月', () => {
    const r = detectSpendingQueryIntent('一共花了多少');
    assert.equal(r?.relativePeriod, 'this_month');
  });

  it('排除：餐饮类目', () => {
    assert.equal(detectSpendingQueryIntent('本月餐饮花了多少'), null);
  });

  it('排除：明细列表', () => {
    assert.equal(detectSpendingQueryIntent('列出本月账单明细'), null);
  });

  it('排除：无关闲聊', () => {
    assert.equal(detectSpendingQueryIntent('你好'), null);
  });

  it('排除：建类目', () => {
    assert.equal(detectSpendingQueryIntent('帮我加个类目'), null);
  });

  it('排除：含金额的记账陈述', () => {
    assert.equal(detectSpendingQueryIntent('昨天晚上花了50吃饭'), null);
    assert.equal(detectSpendingQueryIntent('今天午饭35元'), null);
    assert.equal(detectSpendingQueryIntent('昨天发工资发了5000'), null);
  });
});
