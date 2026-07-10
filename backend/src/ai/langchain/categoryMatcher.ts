/**
 * 类目匹配引擎 — 二级叶子优先，一级消解，默认叶子兜底
 */
import {
  DEFAULT_LEAF_BY_TYPE,
  LEAF_CATEGORY_MATCH,
  PARENT_CATEGORY_KEYWORDS,
  type LeafCategoryMatchConfig,
} from '../../config/categories.js';
import { extractDayPartFromText } from '../parse/temporalContext.js';
import type { DayPart } from '../parse/types.js';
import { logger } from '../../utils/logger.js';

export type CategoryType = 'expense' | 'income';

export interface CategoryRow {
  id: string;
  name: string;
  type: CategoryType | null;
  parent_id: string | null;
}

export type MatchSource =
  | 'learning_rule'
  | 'leaf_keyword'
  | 'leaf_time'
  | 'leaf_name'
  | 'llm'
  | 'semantic_embedding'
  | 'parent_then_leaf'
  | 'default_leaf';

export type MatchLevel = 'leaf' | 'parent' | 'default_leaf';

export interface CategoryMatchResult {
  categoryId: string;
  categoryName: string;
  parentCategoryName?: string;
  matchSource: MatchSource;
  matchLevel: MatchLevel;
}

export interface CategoryTree {
  byId: Map<string, CategoryRow>;
  parents: CategoryRow[];
  childrenByParentId: Map<string, CategoryRow[]>;
  leaves: CategoryRow[];
}

export function buildCategoryTree(categories: CategoryRow[]): CategoryTree {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const parents = categories.filter((c) => !c.parent_id);
  const childrenByParentId = new Map<string, CategoryRow[]>();
  const leaves: CategoryRow[] = [];

  for (const cat of categories) {
    if (cat.parent_id) {
      const list = childrenByParentId.get(cat.parent_id) ?? [];
      list.push(cat);
      childrenByParentId.set(cat.parent_id, list);
      leaves.push(cat);
    } else if (!childrenByParentId.has(cat.id) || childrenByParentId.get(cat.id)!.length === 0) {
      leaves.push(cat);
    }
  }

  for (const [pid, kids] of childrenByParentId) {
    if (kids.length === 0) {
      const parent = byId.get(pid);
      if (parent && !leaves.some((l) => l.id === parent.id)) leaves.push(parent);
    }
  }

  return { byId, parents, childrenByParentId, leaves };
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function isInTimeWindow(now: Date, start: string, end: string): boolean {
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = parseMinutes(start);
  const e = parseMinutes(end);
  if (s <= e) return cur >= s && cur <= e;
  return cur >= s || cur <= e;
}

function textMatchesKeyword(text: string, keyword: string): boolean {
  const lower = text.toLowerCase();
  const kw = keyword.toLowerCase();
  return lower.includes(kw) || text.includes(keyword);
}

function getLeafConfig(leafName: string): LeafCategoryMatchConfig | undefined {
  return LEAF_CATEGORY_MATCH[leafName];
}

function matchLeafByKeywords(text: string, candidates: CategoryRow[]): CategoryRow | null {
  let best: { cat: CategoryRow; len: number } | null = null;

  for (const cat of candidates) {
    const cfg = getLeafConfig(cat.name);
    const keywords = cfg?.keywords ?? [cat.name];
    for (const kw of keywords) {
      if (textMatchesKeyword(text, kw)) {
        if (!best || kw.length > best.len) {
          best = { cat, len: kw.length };
        }
      }
    }
  }
  return best?.cat ?? null;
}

/** 口语时段 → 餐饮叶子名（需配合「吃饭/用餐」等软词或已有时段词） */
const DAY_PART_MEAL_LEAVES: Record<DayPart, string[]> = {
  morning: ['早餐'],
  noon: ['午餐'],
  afternoon: ['午餐'],
  evening: ['晚餐'],
  night: ['晚餐'],
};

const MEAL_SOFT_PHRASES = /吃饭|用餐|吃了|外卖|下馆子|饭店/;

function matchLeafByDayPart(text: string, candidates: CategoryRow[]): CategoryRow | null {
  const part = extractDayPartFromText(text);
  if (!part) return null;

  const preferred = DAY_PART_MEAL_LEAVES[part];
  const hasMealContext = MEAL_SOFT_PHRASES.test(text) || /早餐|午饭|晚饭|午餐|晚餐|中饭|早饭|夜宵/.test(text);
  if (!hasMealContext) return null;

  for (const name of preferred) {
    const cat = candidates.find((c) => c.name === name);
    if (cat) return cat;
  }
  return null;
}

function matchLeafByTime(text: string, candidates: CategoryRow[], now: Date): CategoryRow | null {
  for (const cat of candidates) {
    const cfg = getLeafConfig(cat.name);
    if (!cfg?.timeWindows?.length) continue;

    for (const win of cfg.timeWindows) {
      if (!isInTimeWindow(now, win.start, win.end)) continue;
      const phrases = win.softPhrases ?? [];
      if (phrases.length === 0) return cat;
      if (phrases.some((p) => text.includes(p))) return cat;
    }
  }
  return null;
}

function matchLeafByName(text: string, candidates: CategoryRow[]): CategoryRow | null {
  for (const cat of candidates) {
    if (text.includes(cat.name)) return cat;
  }
  return null;
}

function matchAmongLeaves(
  text: string,
  leaves: CategoryRow[],
  now: Date
): { cat: CategoryRow; source: MatchSource } | null {
  const byKeyword = matchLeafByKeywords(text, leaves);
  if (byKeyword) return { cat: byKeyword, source: 'leaf_keyword' };

  const byDayPart = matchLeafByDayPart(text, leaves);
  if (byDayPart) return { cat: byDayPart, source: 'leaf_time' };

  const byTime = matchLeafByTime(text, leaves, now);
  if (byTime) return { cat: byTime, source: 'leaf_time' };

  const byName = matchLeafByName(text, leaves);
  if (byName) return { cat: byName, source: 'leaf_name' };

  return null;
}

function matchParentByKeywords(text: string, tree: CategoryTree): CategoryRow | null {
  for (const parent of tree.parents) {
    const keywords = PARENT_CATEGORY_KEYWORDS[parent.name] ?? [parent.name];
    if (keywords.some((kw) => textMatchesKeyword(text, kw))) return parent;
  }
  return null;
}

function toResult(
  cat: CategoryRow,
  tree: CategoryTree,
  matchSource: MatchSource,
  matchLevel: MatchLevel
): CategoryMatchResult {
  const parent = cat.parent_id ? tree.byId.get(cat.parent_id) : undefined;
  return {
    categoryId: cat.id,
    categoryName: cat.name,
    parentCategoryName: parent?.name,
    matchSource,
    matchLevel,
  };
}

export function getDefaultLeafCategory(
  tree: CategoryTree,
  type: CategoryType
): CategoryMatchResult | null {
  const defaultName = DEFAULT_LEAF_BY_TYPE[type];
  const leaf = tree.leaves.find((c) => c.name === defaultName && (c.type === type || !c.type));
  if (!leaf) return null;
  return toResult(leaf, tree, 'default_leaf', 'default_leaf');
}

/** 从候选类目 ID/名 resolve 到叶子（学习规则、LLM 后处理） */
export function resolveToLeafCategory(
  candidate: CategoryRow | null,
  text: string,
  tree: CategoryTree,
  now: Date,
  matchSource: MatchSource = 'llm'
): CategoryMatchResult | null {
  if (!candidate) return null;

  if (candidate.parent_id) {
    return toResult(candidate, tree, matchSource, 'leaf');
  }

  const children = tree.childrenByParentId.get(candidate.id) ?? [];
  if (children.length === 0) {
    return toResult(candidate, tree, matchSource, 'parent');
  }

  const among = matchAmongLeaves(text, children, now);
  if (among) {
    return toResult(among.cat, tree, 'parent_then_leaf', 'leaf');
  }

  logger.warn(
    { parent: candidate.name, text: text.slice(0, 60) },
    'category_parent_without_leaf_match'
  );
  return null;
}

/** 主匹配：关键词/时段/一级消解/默认叶子（不含学习规则与 LLM） */
export function matchCategoryFromText(
  text: string,
  categories: CategoryRow[],
  now: Date = new Date(),
  typeHint?: CategoryType
): CategoryMatchResult | null {
  const tree = buildCategoryTree(categories);
  const type = typeHint ?? inferTransactionType(text);

  const scopedLeaves = tree.leaves.filter(
    (c) => !c.type || c.type === type || (type === 'expense' && c.type === 'expense')
  );

  const direct = matchAmongLeaves(text, scopedLeaves, now);
  if (direct) return toResult(direct.cat, tree, direct.source, 'leaf');

  const parent = matchParentByKeywords(text, tree);
  if (parent) {
    const children = (tree.childrenByParentId.get(parent.id) ?? []).filter(
      (c) => !c.type || c.type === type
    );
    if (children.length > 0) {
      const among = matchAmongLeaves(text, children, now);
      if (among) return toResult(among.cat, tree, 'parent_then_leaf', 'leaf');
    } else {
      return toResult(parent, tree, 'parent_then_leaf', 'parent');
    }
  }

  return getDefaultLeafCategory(tree, type);
}

export function isCategorySupportedByText(
  text: string,
  categoryName: string,
  now: Date = new Date()
): boolean {
  const cfg = getLeafConfig(categoryName);
  if (cfg?.keywords.some((kw) => textMatchesKeyword(text, kw))) return true;
  if (cfg?.timeWindows?.some((win) => {
    if (!isInTimeWindow(now, win.start, win.end)) return false;
    const phrases = win.softPhrases ?? [];
    return phrases.length === 0 || phrases.some((p) => text.includes(p));
  })) {
    return true;
  }
  return text.includes(categoryName);
}

export function inferTransactionType(text: string): CategoryType {
  const hasIncome = /工资|收入|到账|兼职|理财|发薪|薪水|入账/.test(text);
  const hasExpense = /花了|支出|消费|买了|付了|付款/.test(text);
  if (hasIncome && !hasExpense) return 'income';
  return 'expense';
}

/** 用户可见类目 + 层级 Prompt 文本 */
export function buildPromptCategoryHierarchy(categories: CategoryRow[]): string {
  const tree = buildCategoryTree(categories);
  const lines: string[] = [];

  for (const parent of tree.parents) {
    const children = tree.childrenByParentId.get(parent.id) ?? [];
    if (children.length > 0) {
      lines.push(`${parent.name}: ${children.map((c) => c.name).join('、')}`);
    } else {
      lines.push(`${parent.name}`);
    }
  }

  const orphanLeaves = tree.leaves.filter((l) => !l.parent_id);
  for (const leaf of orphanLeaves) {
    if (!tree.parents.some((p) => p.id === leaf.id)) {
      lines.push(leaf.name);
    }
  }

  return lines.join('\n');
}
