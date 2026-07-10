/**
 * chatAgentAdapter — general 降级至 chatAgent
 */
import { executeGeneral } from '../../../kernel/executors/generalExecutor.js';
import type { ResolvedContext } from '../../types.js';
import type { ChatTurnResult } from '../../../kernel/types.js';

export async function runChatAgentAdapter(input: {
  userId: string;
  sessionId: string;
  message: string;
  resolved: ResolvedContext;
  fallbackToPlatform?: boolean;
}): Promise<ChatTurnResult> {
  let message = input.message;
  if (input.resolved.rollingSummary?.trim()) {
    message = `[更早对话摘要：${input.resolved.rollingSummary.trim()}]\n\n${message}`;
  }

  const general = await executeGeneral({
    userId: input.userId,
    sessionId: input.sessionId,
    message,
    fallbackToPlatform: input.fallbackToPlatform,
  });

  return {
    reply: general.reply,
    sessionId: general.sessionId,
    ragAvailable: general.ragAvailable,
    modelUsed: general.modelUsed,
    usedFallback: general.usedFallback,
    actionResults: general.actionResults,
  };
}
