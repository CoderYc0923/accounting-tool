/**
 * summaryRollup — 超窗口消息滚动摘要（异步）
 */
import prisma from '../../../config/db.js';
import { env } from '../../../config/env.js';
import { parseContextJson, saveConversationState } from '../../kernel/session/conversationState.js';
import { clearSessionCache } from '../memory/loaders/sessionLoader.js';
import type { ConversationState } from '../../kernel/types.js';

const MAX_SUMMARY_LEN = 2000;

export function scheduleSummaryRollup(
  sessionId: string,
  userId: string,
  messageCount: number,
  state: ConversationState
): void {
  if (env.nodeEnv === 'test') return;
  if (messageCount <= env.aiChatMemoryWindow) return;

  void rollupSummary(sessionId, userId, messageCount, state).catch(() => {
    /* 非阻塞 */
  });
}

async function rollupSummary(
  sessionId: string,
  userId: string,
  messageCount: number,
  state: ConversationState
): Promise<void> {
  const overflow = messageCount - env.aiChatMemoryWindow;
  if (overflow <= 0) return;

  const rows = await prisma.ai_chat_messages.findMany({
    where: { session_id: sessionId },
    orderBy: { created_at: 'asc' },
    take: Math.min(overflow, 10),
    select: { id: true, role: true, content: true },
  });

  if (rows.length === 0) return;
  if (state.rollingSummaryUpTo === rows[rows.length - 1].id) return;

  const chunk = rows
    .map((r) => {
      const role = r.role === 'user' ? '用户' : '助手';
      const text = r.content.trim().slice(0, 80);
      return `${role}：${text}`;
    })
    .join('；');

  const merged = [state.rollingSummary, chunk].filter(Boolean).join('\n').trim();
  const rollingSummary =
    merged.length > MAX_SUMMARY_LEN ? merged.slice(-MAX_SUMMARY_LEN) : merged;

  const nextState: ConversationState = {
    ...state,
    rollingSummary,
    rollingSummaryUpTo: rows[rows.length - 1].id,
  };

  await saveConversationState(sessionId, nextState);
  clearSessionCache(sessionId);

  const row = await prisma.ai_chat_sessions.findFirst({
    where: { id: sessionId, user_id: userId },
    select: { context_json: true },
  });
  if (row) {
    const parsed = parseContextJson(row.context_json);
    if (!parsed.lastTopic && !parsed.pending) {
      /* context 已由 saveConversationState 写入 */
    }
  }
}
