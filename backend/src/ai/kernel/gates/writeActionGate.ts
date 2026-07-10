/**
 * WriteActionGate — 写操作门禁（策略 B：选择性 preview）
 */
import type { ParsedTransactionResult } from '../../parse/parsePipeline.js';
import type { Confidence, GateDecision } from '../types.js';

export interface RecordGateInput {
  parsed: ParsedTransactionResult;
  confidence: Confidence;
  /** 用户 Profile：记账总是确认 */
  forcePreview?: boolean;
}

export interface RecordGateOutput {
  decision: GateDecision;
  missing?: string[];
  preview?: Record<string, unknown>;
}

export function evaluateRecordGate(input: RecordGateInput): RecordGateOutput {
  const { parsed, confidence, forcePreview } = input;

  if (parsed.amount <= 0) {
    return { decision: 'slot_fill', missing: ['amount'] };
  }

  if (forcePreview || parsed.matchSource === 'default_leaf' || confidence === 'medium') {
    return {
      decision: 'preview',
      preview: buildRecordPreview(parsed),
    };
  }

  return { decision: 'executed' };
}

export function buildRecordPreview(parsed: ParsedTransactionResult): Record<string, unknown> {
  return {
    amount: parsed.amount,
    categoryName: parsed.categoryName,
    parentCategoryName: parsed.parentCategoryName,
    transactionDate: parsed.transactionDate,
    type: parsed.type,
    note: parsed.note,
    categoryId: parsed.categoryId,
    matchSource: parsed.matchSource,
  };
}
