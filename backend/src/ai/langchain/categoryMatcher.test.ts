/**
 * categoryMatcher 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCategoryTree,
  inferTransactionType,
  matchCategoryFromText,
  resolveToLeafCategory,
  type CategoryRow,
} from './categoryMatcher.js';

const P_FOOD = 'p-food';
const P_TRANSPORT = 'p-transport';
const P_SHOP = 'p-shop';
const P_INCOME = 'p-income';

const MOCK_CATEGORIES: CategoryRow[] = [
  { id: P_FOOD, name: '餐饮美食', type: 'expense', parent_id: null },
  { id: 'c-breakfast', name: '早餐', type: 'expense', parent_id: P_FOOD },
  { id: 'c-lunch', name: '午餐', type: 'expense', parent_id: P_FOOD },
  { id: 'c-dinner', name: '晚餐', type: 'expense', parent_id: P_FOOD },
  { id: 'c-tea', name: '奶茶', type: 'expense', parent_id: P_FOOD },
  { id: P_TRANSPORT, name: '交通出行', type: 'expense', parent_id: null },
  { id: 'c-metro', name: '地铁', type: 'expense', parent_id: P_TRANSPORT },
  { id: 'c-taxi', name: '打车', type: 'expense', parent_id: P_TRANSPORT },
  { id: 'c-bus', name: '公交', type: 'expense', parent_id: P_TRANSPORT },
  { id: P_SHOP, name: '购物消费', type: 'expense', parent_id: null },
  { id: 'c-daily', name: '日用品', type: 'expense', parent_id: P_SHOP },
  { id: 'c-digital', name: '数码', type: 'expense', parent_id: P_SHOP },
  { id: P_INCOME, name: '收入', type: 'income', parent_id: null },
  { id: 'c-salary', name: '工资', type: 'income', parent_id: P_INCOME },
  { id: 'c-custom-only', name: '宠物', type: 'expense', parent_id: null },
];

const NOON = new Date(2026, 6, 9, 12, 0, 0);
const MORNING_COMMUTE = new Date(2026, 6, 9, 8, 30, 0);
const LATE_NIGHT = new Date(2026, 6, 9, 23, 0, 0);

describe('inferTransactionType', () => {
  it('收入文本', () => {
    assert.equal(inferTransactionType('工资到账5000'), 'income');
  });
  it('支出文本', () => {
    assert.equal(inferTransactionType('今天花了30'), 'expense');
  });
});

describe('matchCategoryFromText — 餐饮', () => {
  it('今天中午吃饭 → 午餐', () => {
    const r = matchCategoryFromText('今天中午吃饭35', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '午餐');
    assert.equal(r?.matchLevel, 'leaf');
  });

  it('35元午饭 → 午餐', () => {
    const r = matchCategoryFromText('35元午饭', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '午餐');
  });

  it('奶茶18 → 奶茶', () => {
    const r = matchCategoryFromText('奶茶18', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '奶茶');
    assert.notEqual(r?.categoryName, '餐饮美食');
  });

  it('外卖25 → 晚餐', () => {
    const r = matchCategoryFromText('外卖25', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '晚餐');
  });

  it('昨天晚上花了50吃饭 → 晚餐（时段语义，非午餐）', () => {
    const eveningRef = new Date(2026, 6, 8, 19, 0, 0);
    const r = matchCategoryFromText('昨天晚上花了50吃饭', MOCK_CATEGORIES, eveningRef);
    assert.equal(r?.categoryName, '晚餐');
    assert.equal(r?.matchSource, 'leaf_time');
  });

  it('仅「吃饭」无时段 → 依赖 referenceTime 窗口', () => {
    const r = matchCategoryFromText('吃饭35', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '午餐');
  });
});

describe('matchCategoryFromText — 交通', () => {
  it('早上地铁6元 → 地铁', () => {
    const r = matchCategoryFromText('早上地铁6元', MOCK_CATEGORIES, MORNING_COMMUTE);
    assert.equal(r?.categoryName, '地铁');
  });

  it('滴滴打车 → 打车', () => {
    const r = matchCategoryFromText('滴滴打车35', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '打车');
  });

  it('深夜时段出行语义 + 打车关键词', () => {
    const r = matchCategoryFromText('打车回家50', MOCK_CATEGORIES, LATE_NIGHT);
    assert.equal(r?.categoryName, '打车');
  });

  it('公交车2元', () => {
    const r = matchCategoryFromText('公交车2元', MOCK_CATEGORIES, MORNING_COMMUTE);
    assert.equal(r?.categoryName, '公交');
  });
});

describe('matchCategoryFromText — 购物/收入', () => {
  it('买了洗发水30 → 日用品', () => {
    const r = matchCategoryFromText('买了洗发水30', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '日用品');
  });

  it('买手机5999 → 数码', () => {
    const r = matchCategoryFromText('买手机5999', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '数码');
  });

  it('工资到账 → 工资', () => {
    const r = matchCategoryFromText('工资到账8000', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '工资');
    assert.equal(r?.matchSource, 'leaf_keyword');
  });
});

describe('matchCategoryFromText — 一级消解与兜底', () => {
  it('仅命中交通分组 + 地铁词 → 地铁', () => {
    const r = matchCategoryFromText('出行坐地铁', MOCK_CATEGORIES, MORNING_COMMUTE);
    assert.equal(r?.categoryName, '地铁');
    assert.equal(r?.matchLevel, 'leaf');
  });

  it('无法分类的支出 → 日用品兜底', () => {
    const r = matchCategoryFromText('随便记一笔20', MOCK_CATEGORIES, NOON);
    assert.equal(r?.categoryName, '日用品');
    assert.equal(r?.matchSource, 'default_leaf');
    assert.notEqual(r?.categoryName, '购物消费');
  });
});

describe('resolveToLeafCategory', () => {
  it('LLM 返回父级餐饮 + 中午吃饭 → 午餐', () => {
    const tree = buildCategoryTree(MOCK_CATEGORIES);
    const parent = tree.byId.get(P_FOOD)!;
    const r = resolveToLeafCategory(parent, '今天中午吃饭35', tree, NOON, 'llm');
    assert.equal(r?.categoryName, '午餐');
    assert.equal(r?.matchSource, 'parent_then_leaf');
  });

  it('已是叶子则直接返回', () => {
    const tree = buildCategoryTree(MOCK_CATEGORIES);
    const leaf = tree.byId.get('c-lunch')!;
    const r = resolveToLeafCategory(leaf, '午饭', tree, NOON, 'learning_rule');
    assert.equal(r?.categoryName, '午餐');
    assert.equal(r?.matchLevel, 'leaf');
  });

  it('无子叶的一级自定义类目可落父级', () => {
    const tree = buildCategoryTree(MOCK_CATEGORIES);
    const custom = tree.byId.get('c-custom-only')!;
    const r = resolveToLeafCategory(custom, '宠物洗澡100', tree, NOON, 'llm');
    assert.equal(r?.categoryName, '宠物');
    assert.equal(r?.matchLevel, 'parent');
  });
});

describe('buildCategoryTree', () => {
  it('叶子数量包含所有二级类目', () => {
    const tree = buildCategoryTree(MOCK_CATEGORIES);
    assert.ok(tree.leaves.length >= 10);
    assert.ok(tree.childrenByParentId.get(P_FOOD)!.length >= 4);
  });
});

describe('LEAF_CATEGORY_MATCH 覆盖', () => {
  it('每个 SYSTEM 预设叶子在配置中存在', async () => {
    const { SYSTEM_CATEGORIES, LEAF_CATEGORY_MATCH } = await import('../../config/categories.js');
    for (const group of SYSTEM_CATEGORIES) {
      for (const child of group.children) {
        assert.ok(LEAF_CATEGORY_MATCH[child], `缺少叶子配置: ${child}`);
        assert.ok(LEAF_CATEGORY_MATCH[child].keywords.length >= 3, `${child} 关键词不足3个`);
      }
    }
  });
});
