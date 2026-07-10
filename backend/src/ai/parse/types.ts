/**
 * 记账解析管道 — 共享类型
 * 管道：RawText → Temporal → Amount → Category → ParseResult
 */
import type { CategoryMatchResult, CategoryType, MatchSource } from '../langchain/categoryMatcher.js';

/** 文本中的时段语义，用于餐次/通勤推断 */
export type DayPart = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night';

export interface TemporalContext {
  /** 记账日期 YYYY-MM-DD */
  transactionDate: string;
  /** 用于类目时段匹配的参考时刻（落在 transactionDate 当天） */
  referenceTime: Date;
  dayPart?: DayPart;
  dateSource: 'explicit' | 'relative' | 'default_today';
}

export interface AmountExtraction {
  amount: number;
  note: string;
}

export interface ParsedTransactionResult {
  amount: number;
  type: CategoryType;
  categoryId: string | null;
  categoryName: string;
  parentCategoryName?: string;
  matchSource?: MatchSource;
  note: string;
  transactionDate: string;
}

/** 管道中间态 — 各 Stage 读写同一上下文，避免参数传递链 */
export interface ParsePipelineContext {
  text: string;
  temporal: TemporalContext;
  amount: AmountExtraction;
  type: CategoryType;
  categoryMatch: CategoryMatchResult | null;
}
