/**
 * executePlan — 非阻塞顺序执行 + Preview 策略 A
 */
import { composePlanReply } from '../../kernel/composer/responseComposer.js';
import { formatPendingSummary } from '../../kernel/session/conversationState.js';
import type {
  ConversationState,
  ExecutionResult,
  IntentKind,
  RoutedIntent,
} from '../../kernel/types.js';
import { runChatAgentAdapter } from '../execute/adapters/chatAgentAdapter.js';
import { executeRoutedIntent } from '../execute/adapters/kernelBridge.js';
import type { ResolvedContext } from '../types.js';
import type { ExecutionPlan, PlanStep } from './types.js';

const WRITE_INTENTS = new Set<IntentKind>([
  'record',
  'destructive_write',
  'budget_write',
  'category_write',
]);

export interface ExecutePlanInput {
  userId: string;
  sessionId: string;
  message: string;
  plan: ExecutionPlan;
  state: ConversationState;
  resolved: ResolvedContext;
  fallbackToPlatform?: boolean;
}

export interface ExecutePlanOutput {
  results: ExecutionResult[];
  state: ConversationState;
  reply: string;
  modelUsed: string;
  usedFallback: boolean;
}

function isWriteIntent(kind: IntentKind): boolean {
  return WRITE_INTENTS.has(kind);
}

function findLastPreviewWriteIndex(
  steps: PlanStep[],
  outcomes: (ExecutionResult | undefined)[]
): number {
  let last = -1;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const outcome = outcomes[i];
    if (!outcome) continue;
    if (isWriteIntent(step.intent.kind) && outcome.gateDecision === 'preview') {
      last = i;
    }
  }
  return last;
}

function buildUnrecognizedResult(stepIndex: number, sourceText: string): ExecutionResult {
  return {
    success: false,
    gateDecision: 'rejected',
    error: 'unrecognized_segment',
    meta: {
      clarifyReply: `第 ${stepIndex + 1} 句「${sourceText}」我没理解清楚，能再说明一下吗？`,
      segmentIndex: stepIndex,
    } as ExecutionResult['meta'],
  };
}

export async function executePlan(input: ExecutePlanInput): Promise<ExecutePlanOutput> {
  const { userId, sessionId, message, plan, resolved, fallbackToPlatform } = input;
  let state = input.state;
  const results: ExecutionResult[] = [];
  const primaryOutcomes: (ExecutionResult | undefined)[] = [];
  let modelUsed = 'kernel';
  let usedFallback = false;

  let pendingBlocked = false;

  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];
    const intent = step.intent;

    if (step.status === 'unrecognized') {
      const r = buildUnrecognizedResult(i, step.sourceText);
      results.push(r);
      primaryOutcomes[i] = r;
      continue;
    }

    if (isWriteIntent(intent.kind) && state.pending && !pendingBlocked) {
      const r: ExecutionResult = {
        success: false,
        action: state.pending.action,
        gateDecision: 'rejected',
        error: 'pending_blocks_new_record',
        meta: { pendingReminder: true },
      };
      results.push(r);
      primaryOutcomes[i] = r;
      pendingBlocked = true;
      continue;
    }

    if (intent.kind === 'general') {
      const general = await runChatAgentAdapter({
        userId,
        sessionId,
        message: intent.sourceText,
        resolved,
        fallbackToPlatform,
      });
      modelUsed = general.modelUsed;
      usedFallback = general.usedFallback;
      const r: ExecutionResult = {
        success: true,
        gateDecision: 'executed',
        meta: { generalReply: general.reply },
      };
      results.push(r);
      primaryOutcomes[i] = r;
      continue;
    }

    const executed = await executeRoutedIntent(userId, intent, state, { deferPending: true });
    results.push(...executed.results);
    primaryOutcomes[i] = executed.results[0];
    state = executed.state;
  }

  // Preview 策略 A：仅最后一笔需 preview 的写操作写入 pending
  const lastPreviewIdx = findLastPreviewWriteIndex(plan.steps, primaryOutcomes);
  if (lastPreviewIdx >= 0) {
    const previewOutcome = primaryOutcomes[lastPreviewIdx];
    if (
      previewOutcome?.gateDecision === 'preview' &&
      previewOutcome.preview &&
      previewOutcome.action
    ) {
      const { createPending } = await import('../../kernel/session/conversationState.js');
      state = { ...state, pending: createPending(previewOutcome.action, previewOutcome.preview) };
    }
  }

  const pendingReminder =
    state.pending && plan.steps.every((s) => s.intent.kind !== 'confirm_pending')
      ? `（您还有待确认：${formatPendingSummary(state.pending.preview)}，回复「确认」或「取消」）`
      : undefined;

  const reply = composePlanReply(results, pendingReminder, plan.mode === 'multi');

  return { results, state, reply, modelUsed, usedFallback };
}
