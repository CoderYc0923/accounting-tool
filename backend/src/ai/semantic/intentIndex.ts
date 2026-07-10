/**
 * 意图边界范例 — 记账 vs 查账
 */
import type { Document } from '@langchain/core/documents';
import type { SemanticIntentKind } from './types.js';

export interface IntentExemplar {
  phrase: string;
  kind: SemanticIntentKind;
}

export const INTENT_EXEMPLARS: IntentExemplar[] = [
  { phrase: '吃饭花了多少', kind: 'spending_query' },
  { phrase: '本月吃饭花了多少', kind: 'spending_query' },
  { phrase: '昨天餐饮花了多少钱', kind: 'spending_query' },
  { phrase: '查一下吃饭支出', kind: 'spending_query' },
  { phrase: '餐饮消费总计', kind: 'spending_query' },
  { phrase: '吃饭花了50', kind: 'record' },
  { phrase: '今天中午吃饭35', kind: 'record' },
  { phrase: '肯德基花了100', kind: 'record' },
  { phrase: '奶茶18元', kind: 'record' },
  { phrase: '发工资5000', kind: 'record' },
];

export function buildIntentExemplarDocuments(): Document[] {
  return INTENT_EXEMPLARS.map((ex, i) => ({
    pageContent: ex.phrase,
    metadata: {
      kind: ex.kind,
      phrase: ex.phrase,
      docId: `intent_ex_${i}_${ex.kind}`,
    },
  }));
}
