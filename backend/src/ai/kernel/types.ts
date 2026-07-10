/**
 * Agent Kernel — 共享类型
 */
import type { ActionType, ActionResult } from '../types/actionResults.js';
import type { SpendingQueryIntent } from '../langchain/spendingQueryIntent.js';
import type { RelativePeriod } from '../../utils/spendingPeriod.js';

export type LastTopicIntent =
  | 'spending_analysis'
  | 'spending_query'
  | 'spending_detail'
  | 'record'
  | 'general';

export interface LastTopic {
  intent: LastTopicIntent;
  relativePeriod?: RelativePeriod;
  month?: string;
  year?: string;
  category?: string;
  updatedAt: string;
}

export interface SpendingDetailParams {
  relativePeriod?: RelativePeriod;
  month?: string;
  year?: string;
  categoryName?: string;
  type: 'expense' | 'income' | 'all';
}

export type IntentKind =
  | 'record'
  | 'spending_query'
  | 'spending_detail'
  | 'confirm_pending'
  | 'reject_pending'
  | 'destructive_write'
  | 'budget_write'
  | 'category_write'
  | 'general';

export type Confidence = 'high' | 'medium' | 'low';

export interface RoutedIntent {
  kind: IntentKind;
  confidence: Confidence;
  sourceText: string;
  spendingQuery?: SpendingQueryIntent;
  spendingDetail?: SpendingDetailParams;
  destructiveKind?: import('./router/detectors/destructiveDetector.js').DestructiveKind;
}

export type GateDecision = 'executed' | 'slot_fill' | 'preview' | 'rejected';

export interface ExecutionResult {
  success: boolean;
  action?: ActionType;
  data?: Record<string, unknown>;
  missing?: string[];
  preview?: Record<string, unknown>;
  error?: string;
  gateDecision: GateDecision;
  /** 供 Composer 使用的附加上下文 */
  meta?: {
    spendingSummaryReply?: string;
    spendingDetailReply?: string;
    clarifyReply?: string;
    pendingReminder?: boolean;
    previewExpired?: boolean;
    generalReply?: string;
    segmentIndex?: number;
  };
}

export interface PendingAction {
  action: ActionType;
  preview: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

export interface ConversationState {
  slotFill?: {
    intent: IntentKind;
    collected: Record<string, unknown>;
    missing: string[];
  };
  pending?: PendingAction;
  lastTopic?: LastTopic;
  rollingSummary?: string;
  rollingSummaryUpTo?: string;
  /** 最近一次 ExecutionPlan（供续填/调试） */
  lastPlan?: {
    mode: 'single' | 'multi';
    stepCount: number;
    plannerSource: string;
    updatedAt: string;
  };
}

export interface ChatTurnInput {
  userId: string;
  sessionId: string;
  message: string;
  fallbackToPlatform?: boolean;
}

export interface ChatTurnResult {
  reply: string;
  sessionId: string;
  ragAvailable: boolean;
  modelUsed: string;
  usedFallback: boolean;
  actionResults: ActionResult[];
}

export function executionToActionResult(result: ExecutionResult): ActionResult | null {
  if (!result.action) return null;
  return {
    action: result.action,
    success: result.success,
    data: result.data,
    preview: result.preview,
    missing: result.missing,
    error: result.error,
  };
}
