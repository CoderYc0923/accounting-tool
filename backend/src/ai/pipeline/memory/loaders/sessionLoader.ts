/**
 * sessionLoader — 读取会话 context_json
 */
import prisma from '../../../../config/db.js';
import { env } from '../../../../config/env.js';
import { parseContextJson } from '../../../kernel/session/conversationState.js';
import type { ConversationState } from '../../../kernel/types.js';

export interface SessionLoadResult {
  state: ConversationState;
  messageCount: number;
}

const sessionCache = new Map<string, { state: ConversationState; messageCount: number; at: number }>();
const CACHE_TTL_MS = 5_000;

export async function loadSessionContext(
  sessionId: string,
  userId: string
): Promise<SessionLoadResult> {
  if (env.nodeEnv === 'test') {
    return { state: {}, messageCount: 0 };
  }

  const cached = sessionCache.get(sessionId);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return { state: cached.state, messageCount: cached.messageCount };
  }

  try {
    const row = await prisma.ai_chat_sessions.findFirst({
      where: { id: sessionId, user_id: userId },
      select: { context_json: true, _count: { select: { ai_chat_messages: true } } },
    });
    if (!row) {
      return { state: {}, messageCount: 0 };
    }
    const state = parseContextJson(row.context_json);
    const messageCount = row._count.ai_chat_messages;
    sessionCache.set(sessionId, { state, messageCount, at: Date.now() });
    return { state, messageCount };
  } catch {
    return { state: {}, messageCount: 0 };
  }
}

export function clearSessionCache(sessionId?: string): void {
  if (sessionId) sessionCache.delete(sessionId);
  else sessionCache.clear();
}
