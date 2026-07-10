/**
 * Persist 阶段 — 消息与 context_json 持久化
 */
import { PrismaChatMessageHistory } from '../../langchain/memory/prismaMessageHistory.js';
import {
  loadConversationState,
  saveConversationState,
} from '../../kernel/session/conversationState.js';
import type { ConversationState, RoutedIntent, ExecutionResult } from '../../kernel/types.js';
import { clearSessionCache, loadSessionContext } from '../memory/loaders/sessionLoader.js';
import { scheduleSummaryRollup } from '../memory/summaryRollup.js';
import { updateLastTopicFromIntent } from './topicTracker.js';

export async function persistTurn(input: {
  userId: string;
  sessionId: string;
  userMessage: string;
  reply: string;
  state: ConversationState;
  intent: RoutedIntent;
  results: ExecutionResult[];
}): Promise<ConversationState> {
  const history = new PrismaChatMessageHistory(input.sessionId, input.userId);
  await history.addUserMessage(input.userMessage);
  await history.addAIMessage(input.reply);

  let state = await loadConversationState(input.sessionId);
  state = {
    ...state,
    pending: input.state.pending,
    slotFill: input.state.slotFill,
    rollingSummary: input.state.rollingSummary ?? state.rollingSummary,
    rollingSummaryUpTo: input.state.rollingSummaryUpTo ?? state.rollingSummaryUpTo,
  };
  state = updateLastTopicFromIntent(state, input.intent, input.results);
  await saveConversationState(input.sessionId, state);
  clearSessionCache(input.sessionId);

  const { messageCount } = await loadSessionContext(input.sessionId, input.userId);
  scheduleSummaryRollup(input.sessionId, input.userId, messageCount + 2, state);

  return state;
}
