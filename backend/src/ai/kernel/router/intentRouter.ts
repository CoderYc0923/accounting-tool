/**
 * IntentRouter — 规则检测器链 + L2 语义边界增强
 */
import {
  detectMessageIntent,
  isRecordLikeStatement,
  isRecordTransactionStatement,
} from '../../parse/messageIntent.js';
import { matchIntent } from '../../semantic/semanticMatcher.js';
import { detectBudgetIntent } from './detectors/budgetDetector.js';
import { detectCategoryCreateIntent } from './detectors/categoryDetector.js';
import { detectDestructiveIntent } from './detectors/destructiveDetector.js';
import type { ConversationState, Confidence, IntentKind, RoutedIntent } from '../types.js';
import type { ResolvedContext } from '../../pipeline/types.js';
import { shouldSuppressRecord } from '../../pipeline/intent/detectors/spendingDetailDetector.js';

const CONFIRM_RE = /^(确认|好的|对|是的|没错|可以|ok|yes)$/i;
const REJECT_RE = /^(取消|不要了|算了|否|不用了|no)$/i;
const QUERY_INDICATORS =
  /多少|多少钱|总计|合计|总共多少|一共多少|几块钱|花了多少|用了多少|消费多少|支出多少|查一下|查看|统计|汇总/;

function routeWithPending(message: string, state: ConversationState): RoutedIntent | null {
  if (!state.pending) return null;
  const trimmed = message.trim();
  if (CONFIRM_RE.test(trimmed)) {
    return { kind: 'confirm_pending', confidence: 'high', sourceText: message };
  }
  if (REJECT_RE.test(trimmed)) {
    return { kind: 'reject_pending', confidence: 'high', sourceText: message };
  }
  return null;
}

function needsSemanticIntent(message: string, preliminary: RoutedIntent): boolean {
  if (preliminary.kind === 'record' && preliminary.confidence === 'medium') {
    return QUERY_INDICATORS.test(message);
  }
  if (preliminary.kind === 'general' && preliminary.confidence === 'low') {
    return QUERY_INDICATORS.test(message) || isRecordLikeStatement(message);
  }
  return false;
}

export function routeIntentRules(
  message: string,
  state: ConversationState,
  resolved?: ResolvedContext
): RoutedIntent {
  const pendingFirst = routeWithPending(message, state);
  if (pendingFirst) return pendingFirst;

  const suppressRecord = shouldSuppressRecord(message, resolved);

  const destructiveKind = detectDestructiveIntent(message);
  if (destructiveKind) {
    return {
      kind: 'destructive_write',
      confidence: 'high',
      sourceText: message,
      destructiveKind,
    };
  }

  if (detectBudgetIntent(message)) {
    return { kind: 'budget_write', confidence: 'high', sourceText: message };
  }

  if (detectCategoryCreateIntent(message)) {
    return { kind: 'category_write', confidence: 'high', sourceText: message };
  }

  if (!suppressRecord && isRecordTransactionStatement(message)) {
    return { kind: 'record', confidence: 'high', sourceText: message };
  }

  if (!suppressRecord && isRecordLikeStatement(message)) {
    return { kind: 'record', confidence: 'medium', sourceText: message };
  }

  const msgIntent = detectMessageIntent(message);
  if (msgIntent.kind === 'spending_query' && msgIntent.spendingQuery) {
    return {
      kind: 'spending_query',
      confidence: 'high',
      sourceText: message,
      spendingQuery: msgIntent.spendingQuery,
    };
  }

  return { kind: 'general', confidence: 'low', sourceText: message };
}

export async function routeIntent(
  message: string,
  state: ConversationState,
  resolved?: ResolvedContext
): Promise<RoutedIntent> {
  const preliminary = routeIntentRules(message, state, resolved);
  if (!needsSemanticIntent(message, preliminary)) {
    return preliminary;
  }

  const semantic = await matchIntent(message);
  if (!semantic) return preliminary;

  if (semantic.kind === 'spending_query') {
    const msgIntent = detectMessageIntent(message);
    return {
      kind: 'spending_query',
      confidence: semantic.confidence,
      sourceText: message,
      spendingQuery: msgIntent.spendingQuery,
    };
  }

  if (semantic.kind === 'record') {
    return {
      kind: 'record',
      confidence: semantic.confidence,
      sourceText: message,
    };
  }

  return preliminary;
}

export type { IntentKind, Confidence, RoutedIntent };
