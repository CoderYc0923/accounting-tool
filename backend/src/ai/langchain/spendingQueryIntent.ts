/**
 * 查账意图识别 — 规则匹配，不依赖 LLM
 * 用于 chatAgent 在 LLM 未调聚合 Tool 时强制 SQL 兜底
 *
 * 注意：含具体金额的记账陈述由 messageIntent 优先排除，此处不再命中
 */
import { isRecordTransactionStatement } from '../parse/messageIntent.js';
import type { RelativePeriod } from '../../utils/spendingPeriod.js';

export interface SpendingQueryIntent {
  kind: 'spending_total';
  relativePeriod?: RelativePeriod;
  month?: string;
  year?: string;
  type: 'expense' | 'income' | 'both';
}

const SPENDING_VERB =
  /花了|支出|消费|开销|用了|收入|赚了|入账|总共|一共|总计|合计|多少|多少钱/;

/** 明细列表类问法，不走总额聚合 */
export const DETAIL_HINT = /明细|列表|流水|账单记录|最近几笔|列出来|罗列|清单|有哪些账/;

/** 类目/结构类问法，交给 get_category_breakdown */
const CATEGORY_HINT =
  /餐饮|交通|购物|娱乐|医疗|教育|宠物|类目|分类|各项|排名|占比|结构|哪类|哪个类/;

/**
 * 识别「某时间段总支出/总收入」类问法
 * @returns null 表示非聚合查账或未命中规则
 */
export function detectSpendingQueryIntent(message: string): SpendingQueryIntent | null {
  const text = message.trim();
  if (!text || DETAIL_HINT.test(text)) return null;
  if (isRecordTransactionStatement(text)) return null;
  if (!SPENDING_VERB.test(text)) return null;

  const hasCategoryHint = CATEGORY_HINT.test(text);
  if (hasCategoryHint) return null;

  let type: 'expense' | 'income' | 'both' = 'expense';
  const hasIncome = /收入|赚了|入账/.test(text);
  const hasExpense = /支出|花了|消费|开销|用了/.test(text);
  if (hasIncome && !hasExpense) type = 'income';
  if (/收支|支出和收入|收入与支出|收入和支出/.test(text)) type = 'both';

  if (/今天|今日/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'today', type };
  }
  if (/昨天/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'yesterday', type };
  }
  if (/上上周/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'week_before_last', type };
  }
  if (/上周|上个星期|上一周/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'last_week', type };
  }
  if (/本周|这周|这个星期/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'this_week', type };
  }
  if (/近7天|最近7天|最近七天|前7天|前七天|近一周/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'last_7_days', type };
  }
  if (/近30天|最近30天|近一个月|最近一个月/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'last_30_days', type };
  }
  if (/上月|上个月|上一月/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'last_month', type };
  }
  if (/本月|这个月|当月|这月/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'this_month', type };
  }
  if (/去年/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'last_year', type };
  }
  if (/今年|本年/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'this_year', type };
  }

  const monthMatch = text.match(/(\d{4})年(\d{1,2})月/);
  if (monthMatch) {
    const month = `${monthMatch[1]}-${monthMatch[2].padStart(2, '0')}`;
    return { kind: 'spending_total', month, type };
  }

  const yearOnly = text.match(/(\d{4})年/);
  if (yearOnly && !/\d{1,2}月/.test(text)) {
    return { kind: 'spending_total', year: yearOnly[1], type };
  }

  if (/花了多少|支出多少|消费多少|用了多少|总共多少|一共多少|多少钱/.test(text)) {
    return { kind: 'spending_total', relativePeriod: 'this_month', type };
  }

  return null;
}
