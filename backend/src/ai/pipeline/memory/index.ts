/**
 * Memory 阶段 — resolveMemory 统一出口
 */
import { env } from '../../../config/env.js';
import type { PipelineEntry } from '../types.js';
import type { ResolvedContext } from '../types.js';
import { resolveContextFields } from './contextResolver.js';
import { loadSessionContext } from './loaders/sessionLoader.js';
import { loadRecentMessages } from './loaders/messageLoader.js';
import { tryContextParseLlm } from '../llm/contextParseAdapter.js';

export interface ResolveMemoryInput {
  userId: string;
  sessionId: string;
  message: string;
  entry?: PipelineEntry;
}

export async function resolveMemory(input: ResolveMemoryInput): Promise<ResolvedContext> {
  const entry = input.entry ?? 'ai_tab';
  const { state } = await loadSessionContext(input.sessionId, input.userId);
  const recentMessages =
    entry === 'quick_ask'
      ? []
      : await loadRecentMessages(input.sessionId, input.userId, env.aiChatMemoryWindow);

  const fields = resolveContextFields(input.message, state, recentMessages, entry);

  let resolved: ResolvedContext = {
    sessionId: input.sessionId,
    entry,
    recentMessages,
    ...fields,
  };

  if (resolved.isAmbiguous && env.aiContextParseLlm) {
    const llmResolved = await tryContextParseLlm(input.userId, input.message, resolved);
    if (llmResolved) resolved = llmResolved;
  }

  return resolved;
}
