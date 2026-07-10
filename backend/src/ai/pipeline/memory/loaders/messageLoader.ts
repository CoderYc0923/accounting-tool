/**
 * messageLoader — 加载近期对话消息
 */
import { HumanMessage, AIMessage, type BaseMessage } from '@langchain/core/messages';
import prisma from '../../../../config/db.js';
import { env } from '../../../../config/env.js';
import type { ai_chat_message_role } from '@prisma/client';

function rowToMessage(role: ai_chat_message_role, content: string): BaseMessage {
  if (role === 'assistant') return new AIMessage(content);
  return new HumanMessage(content);
}

export async function loadRecentMessages(
  sessionId: string,
  userId: string,
  limit = env.aiChatMemoryWindow
): Promise<BaseMessage[]> {
  if (env.nodeEnv === 'test') return [];

  try {
    const session = await prisma.ai_chat_sessions.findFirst({
      where: { id: sessionId, user_id: userId },
      select: { id: true },
    });
    if (!session) return [];

    const rows = await prisma.ai_chat_messages.findMany({
      where: { session_id: sessionId },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { role: true, content: true },
    });
    return rows.reverse().map((r) => rowToMessage(r.role, r.content));
  } catch {
    return [];
  }
}

export function getUserTextsFromMessages(messages: BaseMessage[], max = 5): string[] {
  const texts: string[] = [];
  for (let i = messages.length - 1; i >= 0 && texts.length < max; i--) {
    const msg = messages[i];
    if (msg._getType() === 'human') {
      const content = typeof msg.content === 'string' ? msg.content : '';
      if (content.trim()) texts.unshift(content.trim());
    }
  }
  return texts;
}
