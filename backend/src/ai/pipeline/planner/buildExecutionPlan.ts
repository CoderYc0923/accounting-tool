/**
 * buildExecutionPlan — L0 规则 → L1 LLM → L2 fallback
 */
import { env } from '../../../config/env.js';
import {
  detectRuleBasedMultiIntent,
  mightBeMultiIntent,
  planIntents,
  routeSegmentsToIntents,
} from '../../kernel/planner/intentPlanner.js';
import type { ConversationState, IntentKind, RoutedIntent } from '../../kernel/types.js';
import { routeIntentWithContext } from '../intent/index.js';
import type { ResolvedContext } from '../types.js';
import { segmentMessage } from './segmentMessage.js';
import type { ExecutionPlan, PlanStep } from './types.js';

const ACTIONABLE_KINDS = new Set<IntentKind>([
  'record',
  'spending_query',
  'spending_detail',
  'destructive_write',
  'budget_write',
  'category_write',
  'confirm_pending',
  'reject_pending',
]);

function isActionable(kind: IntentKind): boolean {
  return ACTIONABLE_KINDS.has(kind);
}

function toPlanStep(index: number, intent: RoutedIntent, status: PlanStep['status'] = 'pending'): PlanStep {
  return { index, sourceText: intent.sourceText, intent, status };
}

function buildFromIntents(
  intents: RoutedIntent[],
  plannerSource: ExecutionPlan['plannerSource']
): ExecutionPlan {
  const steps = intents.map((intent, i) => toPlanStep(i, intent));
  return {
    mode: steps.length > 1 ? 'multi' : 'single',
    steps,
    plannerSource,
  };
}

async function routeSegments(
  segments: ReturnType<typeof segmentMessage>,
  state: ConversationState,
  resolved: ResolvedContext
): Promise<RoutedIntent[]> {
  const intents: RoutedIntent[] = [];
  for (const seg of segments) {
    const routed = await routeIntentWithContext(seg.text, state, resolved);
    intents.push({ ...routed, sourceText: seg.text });
  }
  return intents;
}

function countActionable(intents: RoutedIntent[]): number {
  return intents.filter((i) => isActionable(i.kind) && i.kind !== 'confirm_pending' && i.kind !== 'reject_pending').length;
}

/** 多金额启发：单段内出现 2+ 金额 */
function hasMultipleAmounts(message: string): boolean {
  const matches = message.match(/\d+(?:\.\d{1,2})?/g);
  return (matches?.length ?? 0) >= 2;
}

export async function buildExecutionPlan(
  userId: string,
  message: string,
  state: ConversationState,
  resolved: ResolvedContext
): Promise<ExecutionPlan> {
  const trimmed = message.trim();

  // pending 确认/取消、跟进明细 — 保持单步
  const wholeIntent = await routeIntentWithContext(trimmed, state, resolved);
  if (
    wholeIntent.kind === 'confirm_pending' ||
    wholeIntent.kind === 'reject_pending' ||
    wholeIntent.kind === 'spending_detail'
  ) {
    return {
      mode: 'single',
      steps: [toPlanStep(0, wholeIntent)],
      plannerSource: 'single',
    };
  }

  if (!env.aiUseMultiPlan) {
    return {
      mode: 'single',
      steps: [toPlanStep(0, wholeIntent)],
      plannerSource: 'single',
    };
  }

  // L0: 规则切分 + 逐段路由
  const segments = segmentMessage(trimmed);
  if (segments.length >= 2) {
    const segmentIntents = await routeSegments(segments, state, resolved);
    const actionable = countActionable(segmentIntents);

    if (actionable >= 2) {
      return buildFromIntents(segmentIntents, 'rule');
    }

    // L3: 部分段可识别、部分 general
    const hasGeneral = segmentIntents.some((i) => i.kind === 'general');
    if (actionable >= 1 && hasGeneral && segmentIntents.length >= 2) {
      const steps = segmentIntents.map((intent, i) =>
        toPlanStep(
          i,
          intent,
          intent.kind === 'general' && intent.confidence === 'low' ? 'unrecognized' : 'pending'
        )
      );
      return { mode: 'multi', steps, plannerSource: 'rule' };
    }
  }

  // L0b: 规则快速检测 record+query 等（无需切分也能识别）
  const ruleMulti = detectRuleBasedMultiIntent(trimmed);
  if (ruleMulti && ruleMulti.length >= 2) {
    return buildFromIntents(ruleMulti, 'rule');
  }

  // L1: LLM 拆句
  if (mightBeMultiIntent(trimmed) || hasMultipleAmounts(trimmed)) {
    const llmIntents = await planIntents(userId, trimmed);
    if (llmIntents && llmIntents.length >= 2) {
      return buildFromIntents(llmIntents, 'llm');
    }
  }

  // L2: fallback — 若切分后仅 1 个可执行意图，不强行多步
  if (segments.length >= 2) {
    const segmentIntents = await routeSegments(segments, state, resolved);
    const routed = routeSegmentsToIntents(segmentIntents);
    if (routed.length >= 2) {
      return buildFromIntents(routed, 'fallback');
    }
  }

  return {
    mode: 'single',
    steps: [toPlanStep(0, wholeIntent)],
    plannerSource: 'single',
  };
}
