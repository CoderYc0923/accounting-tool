/**
 * detector 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectBudgetIntent } from './budgetDetector.js';
import { detectCategoryCreateIntent } from './categoryDetector.js';
import { detectDestructiveIntent } from './destructiveDetector.js';
import { detectRuleBasedMultiIntent } from '../../planner/intentPlanner.js';

describe('destructiveDetector', () => {
  it('删除账单 → delete_transaction', () => {
    assert.equal(detectDestructiveIntent('删除昨天午餐那笔账单'), 'delete_transaction');
  });

  it('删除类目 → delete_category', () => {
    assert.equal(detectDestructiveIntent('删除类目「测试」'), 'delete_category');
  });
});

describe('budgetDetector', () => {
  it('设置预算', () => {
    assert.equal(detectBudgetIntent('把总预算设为5000'), true);
  });
});

describe('categoryDetector', () => {
  it('创建类目', () => {
    assert.equal(detectCategoryCreateIntent('新建一个类目叫宠物'), true);
  });
});

describe('multi-intent', () => {
  it('记账+查账拆句', () => {
    const intents = detectRuleBasedMultiIntent('昨天花了50吃饭，昨天花了多少');
    assert.ok(intents && intents.length >= 2);
  });
});
