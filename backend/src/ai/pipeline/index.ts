/**
 * Pipeline — 对话主路径编排入口
 */
import { isChromaAvailable } from '../langchain/rag/vectorStore.js';
import { composeReplyWithPolish } from '../kernel/composer/responseComposer.js';
import {
  formatPendingSummary,
  loadConversationState,
  pruneExpiredPending,
  saveConversationState,
} from '../kernel/session/conversationState.js';
import {
  executionToActionResult,
  type ChatTurnResult,
  type ExecutionResult,
  type RoutedIntent,
} from '../kernel/types.js';
import { resolveMemory } from './memory/index.js';
import { routeIntentWithContext } from './intent/index.js';
import { runChatAgentAdapter } from './execute/index.js';
import { buildClarifyResult, composeClarifyReply } from './output/index.js';
import { persistTurn } from './persist/index.js';
import { buildExecutionPlan, executePlan } from './planner/index.js';
import type { PipelineTurnInput } from './types.js';

export async function runChatTurn(input: PipelineTurnInput): Promise<ChatTurnResult> {
  const { userId, sessionId, message, entry = 'ai_tab' } = input;
  const ragAvailable = await isChromaAvailable();
  let state = pruneExpiredPending(await loadConversationState(sessionId));
  const resolved = await resolveMemory({ userId, sessionId, message, entry });

  if (resolved.isAmbiguous && resolved.entry !== 'quick_ask') {
    const clarifyResult = buildClarifyResult(message, resolved);
    const reply = composeClarifyReply(clarifyResult);
    await persistTurn({
      userId,
      sessionId,
      userMessage: message,
      reply,
      state,
      intent: { kind: 'general', confidence: 'low', sourceText: message },
      results: [clarifyResult],
    });
    return buildResult(reply, sessionId, ragAvailable, 'kernel', false, [clarifyResult]);
  }

  const plan = await buildExecutionPlan(userId, message, state, resolved);
  state = {
    ...state,
    lastPlan: {
      mode: plan.mode,
      stepCount: plan.steps.length,
      plannerSource: plan.plannerSource,
      updatedAt: new Date().toISOString(),
    },
  };

  // 单步 general 低置信 → chatAgent
  if (
    plan.mode === 'single' &&
    plan.steps.length === 1 &&
    plan.steps[0].intent.kind === 'general' &&
    plan.steps[0].intent.confidence === 'low'
  ) {
    const general = await runChatAgentAdapter({
      userId,
      sessionId,
      message,
      resolved,
      fallbackToPlatform: input.fallbackToPlatform,
    });
    return {
      reply: appendPendingReminder(general.reply, state),
      sessionId: general.sessionId,
      ragAvailable: general.ragAvailable,
      modelUsed: general.modelUsed,
      usedFallback: general.usedFallback,
      actionResults: general.actionResults,
    };
  }

  const executed = await executePlan({
    userId,
    sessionId,
    message,
    plan,
    state,
    resolved,
    fallbackToPlatform: input.fallbackToPlatform,
  });

  state = executed.state;
  const results = executed.results;
  const primaryIntent: RoutedIntent =
    plan.steps[0]?.intent ?? (await routeIntentWithContext(message, state, resolved));

  await saveConversationState(sessionId, state);
  const templateReply = executed.reply;
  const reply = await composeReplyWithPolish(userId, templateReply, results);
  await persistTurn({
    userId,
    sessionId,
    userMessage: message,
    reply,
    state,
    intent: primaryIntent,
    results,
  });

  return buildResult(
    reply,
    sessionId,
    ragAvailable,
    executed.modelUsed,
    executed.usedFallback,
    results
  );
}

function appendPendingReminder(
  reply: string,
  state: { pending?: { preview: Record<string, unknown> } }
): string {
  if (!state.pending) return reply;
  return `${reply}\n\n（您还有待确认：${formatPendingSummary(state.pending.preview)}，回复「确认」或「取消」）`;
}

function buildResult(
  reply: string,
  sessionId: string,
  ragAvailable: boolean,
  modelUsed: string,
  usedFallback: boolean,
  results: ExecutionResult[]
): ChatTurnResult {
  const actionResults = results
    .map(executionToActionResult)
    .filter((r): r is NonNullable<typeof r> => r !== null);

  return {
    reply,
    sessionId,
    ragAvailable,
    modelUsed,
    usedFallback,
    actionResults,
  };
}
