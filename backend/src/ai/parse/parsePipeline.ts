/**
 * ParsePipeline — 记账解析编排（Chain of Responsibility 风格）
 *
 * 阶段顺序：
 * 1. TemporalResolver — 日期 + 时段参考
 * 2. AmountExtractor — 金额
 * 3. TypeInference — 收支类型
 * 4. CategoryClassifier — 叶子类目（外部 categoryMatcher）
 *
 * parseAgent 负责：学习规则 / LLM 兜底，最终调用 assembleParseResult
 */
import {
  inferTransactionType,
  type CategoryMatchResult,
  type CategoryRow,
} from '../langchain/categoryMatcher.js';
import { extractAmountFromText } from './amountExtractor.js';
import { resolveTemporalContext } from './temporalContext.js';
import type { ParsedTransactionResult, ParsePipelineContext, TemporalContext } from './types.js';

export function createParseContext(text: string, now?: Date): ParsePipelineContext {
  const temporal = resolveTemporalContext(text, now);
  const amount = extractAmountFromText(text);
  const type = inferTransactionType(text);

  return {
    text,
    temporal,
    amount,
    type,
    categoryMatch: null,
  };
}

export function assembleParseResult(
  ctx: ParsePipelineContext,
  categoryMatch: CategoryMatchResult | null,
  amountOverride?: number
): ParsedTransactionResult {
  const { amount, note } = ctx.amount;
  const resolvedAmount = amountOverride && amountOverride > 0 ? amountOverride : amount;

  return {
    amount: resolvedAmount,
    type: ctx.type,
    categoryId: categoryMatch?.categoryId ?? null,
    categoryName: categoryMatch?.categoryName ?? '日用品',
    parentCategoryName: categoryMatch?.parentCategoryName,
    matchSource: categoryMatch?.matchSource,
    note: note || ctx.text,
    transactionDate: ctx.temporal.transactionDate,
  };
}

/** 供 categoryMatcher 使用的参考时刻 */
export function getCategoryReferenceTime(ctx: ParsePipelineContext): Date {
  return ctx.temporal.referenceTime;
}

export type { TemporalContext, CategoryRow, CategoryMatchResult, ParsePipelineContext, ParsedTransactionResult };
