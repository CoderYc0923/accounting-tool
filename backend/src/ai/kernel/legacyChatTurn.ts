/**
 * legacyChatTurn — Pipeline 关闭时的 Kernel 直跑路径（回退）
 */
import { isChromaAvailable } from '../langchain/rag/vectorStore.js';
import { PrismaChatMessageHistory } from '../langchain/memory/prismaMessageHistory.js';
import { composeReply, composeReplyWithPolish } from './composer/responseComposer.js';
import { executeBudget } from './executors/budgetExecutor.js';
import { executeCategoryCreate } from './executors/categoryExecutor.js';
import { executeConfirmPending, executeRejectPending } from './executors/confirmExecutor.js';
import { executeDestructive } from './executors/destructiveExecutor.js';
import { executeGeneral } from './executors/generalExecutor.js';
import { executeRecord } from './executors/recordExecutor.js';
import { executeSpendingQuery } from './executors/queryExecutor.js';
import { detectRuleBasedMultiIntent, planIntents } from './planner/intentPlanner.js';
import { routeIntent } from './router/intentRouter.js';
import {
  createPending,
  formatPendingSummary,
  loadConversationState,
  pruneExpiredPending,
  saveConversationState,
} from './session/conversationState.js';
import {
  executionToActionResult,
  type ChatTurnInput,
  type ChatTurnResult,
  type ConversationState,
  type ExecutionResult,
  type IntentKind,
  type RoutedIntent,
} from './types.js';

const WRITE_INTENTS = new Set<IntentKind>([
  'record',
  'destructive_write',
  'budget_write',
  'category_write',
]);

export async function legacyChatTurn(input: ChatTurnInput): Promise<ChatTurnResult> {
  const { userId, sessionId, message } = input;
  const ragAvailable = await isChromaAvailable();
  let state = pruneExpiredPending(await loadConversationState(sessionId));
  const intent = await routeIntent(message, state);
  const results: ExecutionResult[] = [];
  const modelUsed = 'kernel';
  const usedFallback = false;

  if (intent.kind === 'general' && intent.confidence === 'low') {
    const multi =
      detectRuleBasedMultiIntent(message) ?? (await planIntents(userId, message));
    if (multi && multi.length >= 2) {
      for (const sub of multi) {
        if (WRITE_INTENTS.has(sub.kind) && state.pending) {
          results.push({
            success: false,
            action: state.pending.action,
            gateDecision: 'rejected',
            error: 'pending_blocks_new_record',
            meta: { pendingReminder: true },
          });
          break;
        }
        const executed = await executeRoutedIntent(userId, sub, state);
        results.push(...executed.results);
        state = executed.state;
      }
      await saveConversationState(sessionId, state);
      const pendingReminder = buildPendingReminder(state, intent.kind);
      const templateReply = composeReply(results, pendingReminder);
      const reply = await composeReplyWithPolish(userId, templateReply, results);
      await persistMessages(sessionId, userId, message, reply);
      return buildResult(reply, sessionId, ragAvailable, modelUsed, usedFallback, results);
    }

    const general = await executeGeneral({
      userId,
      sessionId,
      message,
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

  if (WRITE_INTENTS.has(intent.kind) && state.pending) {
    results.push({
      success: false,
      action: state.pending.action,
      gateDecision: 'rejected',
      error: 'pending_blocks_new_record',
      meta: { pendingReminder: true },
    });
    const pendingReminder = `（待确认：${formatPendingSummary(state.pending.preview)}）`;
    const reply = composeReply(results, pendingReminder);
    await persistMessages(sessionId, userId, message, reply);
    return buildResult(reply, sessionId, ragAvailable, modelUsed, usedFallback, results);
  }

  const executed = await executeRoutedIntent(userId, intent, state);
  results.push(...executed.results);
  state = executed.state;

  await saveConversationState(sessionId, state);

  const pendingReminder = buildPendingReminder(state, intent.kind);
  const templateReply = composeReply(results, pendingReminder);
  const reply = await composeReplyWithPolish(userId, templateReply, results);
  await persistMessages(sessionId, userId, message, reply);

  return buildResult(reply, sessionId, ragAvailable, modelUsed, usedFallback, results);
}

async function executeRoutedIntent(
  userId: string,
  intent: RoutedIntent,
  state: ConversationState
): Promise<{ results: ExecutionResult[]; state: ConversationState }> {
  const results: ExecutionResult[] = [];

  switch (intent.kind) {
    case 'confirm_pending': {
      const { result, nextState } = await executeConfirmPending(userId, state);
      return { results: [result], state: nextState };
    }
    case 'reject_pending': {
      const { result, nextState } = executeRejectPending(state);
      return { results: [result], state: nextState };
    }
    case 'record': {
      const result = await executeRecord(userId, intent.sourceText, intent.confidence);
      results.push(result);
      if (result.gateDecision === 'preview' && result.preview && result.action) {
        return {
          results,
          state: { ...state, pending: createPending(result.action, result.preview) },
        };
      }
      break;
    }
    case 'spending_query': {
      if (intent.spendingQuery) {
        results.push(await executeSpendingQuery(userId, intent.spendingQuery));
      }
      break;
    }
    case 'destructive_write': {
      if (intent.destructiveKind) {
        const result = await executeDestructive(userId, intent.destructiveKind, intent.sourceText);
        results.push(result);
        if (result.gateDecision === 'preview' && result.preview && result.action) {
          return {
            results,
            state: { ...state, pending: createPending(result.action, result.preview) },
          };
        }
      }
      break;
    }
    case 'budget_write': {
      const result = await executeBudget(userId, intent.sourceText);
      results.push(result);
      if (result.gateDecision === 'preview' && result.preview && result.action) {
        return {
          results,
          state: { ...state, pending: createPending(result.action, result.preview) },
        };
      }
      break;
    }
    case 'category_write': {
      const result = await executeCategoryCreate(userId, intent.sourceText);
      results.push(result);
      if (result.gateDecision === 'preview' && result.preview && result.action) {
        return {
          results,
          state: { ...state, pending: createPending(result.action, result.preview) },
        };
      }
      break;
    }
    default:
      break;
  }

  return { results, state };
}

function buildPendingReminder(state: ConversationState, intentKind: IntentKind): string | undefined {
  if (!state.pending || intentKind === 'confirm_pending') return undefined;
  return `（您还有待确认：${formatPendingSummary(state.pending.preview)}，回复「确认」或「取消」）`;
}

function appendPendingReminder(reply: string, state: ConversationState): string {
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

async function persistMessages(
  sessionId: string,
  userId: string,
  userMessage: string,
  reply: string
): Promise<void> {
  const history = new PrismaChatMessageHistory(sessionId, userId);
  await history.addUserMessage(userMessage);
  await history.addAIMessage(reply);
}
