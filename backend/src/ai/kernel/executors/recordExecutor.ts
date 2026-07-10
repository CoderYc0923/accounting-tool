/**
 * RecordExecutor — 确定性记账（Parse Pipeline + Gate）
 */
import { runParseAgent } from '../../langchain/agents/parseAgent.js';
import { createTransaction } from '../../../services/transactionService.js';
import { extractLearnablePhrase } from '../../semantic/phraseExtractor.js';
import { evaluateRecordGate, buildRecordPreview } from '../gates/writeActionGate.js';
import { getUserAlwaysConfirmRecord } from '../session/userAiPreferences.js';
import type { Confidence, ExecutionResult } from '../types.js';

export async function executeRecord(
  userId: string,
  text: string,
  confidence: Confidence
): Promise<ExecutionResult> {
  const parsed = await runParseAgent(userId, text);
  const forcePreview = await getUserAlwaysConfirmRecord(userId);
  const gate = evaluateRecordGate({ parsed, confidence, forcePreview });

  if (gate.decision === 'slot_fill') {
    return {
      success: false,
      action: 'transaction_created',
      missing: gate.missing,
      gateDecision: 'slot_fill',
      error: 'missing_fields',
    };
  }

  if (gate.decision === 'preview') {
    return {
      success: false,
      action: 'transaction_created',
      preview: { ...(gate.preview ?? buildRecordPreview(parsed)), sourceText: text },
      gateDecision: 'preview',
      error: 'awaiting_confirmation',
    };
  }

  if (!parsed.categoryId) {
    return {
      success: false,
      action: 'transaction_created',
      missing: ['category'],
      gateDecision: 'slot_fill',
      error: 'missing_category',
    };
  }

  const learnPhrase = extractLearnablePhrase(text, parsed.note) ?? undefined;

  const { id, transactionDate } = await createTransaction(userId, {
    amount: parsed.amount,
    categoryId: parsed.categoryId,
    type: parsed.type,
    note: parsed.note,
    transactionDate: parsed.transactionDate,
    learnKeyword: learnPhrase,
    sourceText: text,
    categoryName: parsed.categoryName,
    parentCategoryName: parsed.parentCategoryName,
    matchSource: parsed.matchSource,
    learnTrigger: parsed.matchSource === 'llm' ? 'llm' : undefined,
  });

  return {
    success: true,
    action: 'transaction_created',
    gateDecision: 'executed',
    data: {
      id,
      amount: parsed.amount,
      categoryName: parsed.categoryName,
      transactionDate,
      type: parsed.type,
      note: parsed.note,
    },
  };
}

/** 从 pending preview 确认落库 */
export async function executeRecordFromPreview(
  userId: string,
  preview: Record<string, unknown>
): Promise<ExecutionResult> {
  const categoryId = String(preview.categoryId ?? '');
  const amount = Number(preview.amount ?? 0);
  if (!categoryId || amount <= 0) {
    return {
      success: false,
      action: 'transaction_created',
      gateDecision: 'rejected',
      error: 'invalid_preview',
    };
  }

  const note = String(preview.note ?? '');
  const sourceText = String(preview.sourceText ?? note);

  const { id, transactionDate } = await createTransaction(userId, {
    amount,
    categoryId,
    type: (preview.type as 'expense' | 'income') ?? 'expense',
    note,
    transactionDate: String(preview.transactionDate ?? new Date().toISOString().slice(0, 10)),
    sourceText,
    categoryName: String(preview.categoryName ?? ''),
    parentCategoryName: preview.parentCategoryName
      ? String(preview.parentCategoryName)
      : undefined,
    matchSource: preview.matchSource as import('../../langchain/categoryMatcher.js').MatchSource,
    learnTrigger: 'preview_confirmed',
  });

  return {
    success: true,
    action: 'transaction_created',
    gateDecision: 'executed',
    data: {
      id,
      amount,
      categoryName: String(preview.categoryName ?? ''),
      transactionDate,
      type: preview.type ?? 'expense',
      note: preview.note,
    },
  };
}
