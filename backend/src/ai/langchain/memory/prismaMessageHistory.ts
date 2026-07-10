/**
 * Prisma ChatMessageHistory — LangChain Memory 适配
 * 职责：将 ai_chat_messages 表读写适配为 BaseChatMessageHistory
 * Agent 链路：chatAgent → AgentExecutor Memory → 本模块
 */
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages';
import { BaseChatMessageHistory } from '@langchain/core/chat_history';
import prisma from '../../../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import type { ai_chat_context_type, ai_chat_message_role } from '@prisma/client';

/** 确保会话存在，不存在则创建 */
export async function ensureSession(
  userId: string,
  sessionId?: string,
  contextType: ai_chat_context_type = 'general'
): Promise<string> {
  if (sessionId) {
    const existing = await prisma.ai_chat_sessions.findFirst({
      where: { id: sessionId, user_id: userId },
    });
    if (existing) return existing.id;
  }

  const id = sessionId ?? uuidv4();
  await prisma.ai_chat_sessions.upsert({
    where: { id },
    create: { id, user_id: userId, context_type: contextType, title: '新对话' },
    update: { updated_at: new Date() },
  });
  return id;
}

/** 将 DB 行转为 LangChain BaseMessage */
function rowToMessage(role: ai_chat_message_role, content: string): BaseMessage {
  switch (role) {
    case 'user':
      return new HumanMessage(content);
    case 'assistant':
      return new AIMessage(content);
    case 'system':
      return new SystemMessage(content);
    case 'tool':
      return new ToolMessage({ content, tool_call_id: 'unknown' });
    default:
      return new HumanMessage(content);
  }
}

/** 将 LangChain 消息映射为 DB role */
function messageToRole(message: BaseMessage): ai_chat_message_role {
  const type = message._getType();
  if (type === 'human') return 'user';
  if (type === 'ai') return 'assistant';
  if (type === 'system') return 'system';
  if (type === 'tool') return 'tool';
  return 'user';
}

export class PrismaChatMessageHistory extends BaseChatMessageHistory {
  lc_namespace = ['accounting', 'ai', 'PrismaChatMessageHistory'];

  constructor(
    private readonly sessionId: string,
    private readonly userId: string
  ) {
    super();
  }

  /** 读取会话历史消息（全量，供 UI 分页等场景） */
  async getMessages(): Promise<BaseMessage[]> {
    const session = await prisma.ai_chat_sessions.findFirst({
      where: { id: this.sessionId, user_id: this.userId },
    });
    if (!session) return [];

    const rows = await prisma.ai_chat_messages.findMany({
      where: { session_id: this.sessionId },
      orderBy: { created_at: 'asc' },
      select: { role: true, content: true },
    });
    return rows.map((r) => rowToMessage(r.role, r.content));
  }

  /** 读取最近 N 条消息（时间升序），供 Agent Memory 滑动窗口 */
  async getRecentMessages(limit: number): Promise<BaseMessage[]> {
    const session = await prisma.ai_chat_sessions.findFirst({
      where: { id: this.sessionId, user_id: this.userId },
    });
    if (!session) return [];

    const rows = await prisma.ai_chat_messages.findMany({
      where: { session_id: this.sessionId },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { role: true, content: true },
    });
    return rows.reverse().map((r) => rowToMessage(r.role, r.content));
  }

  async addMessage(message: BaseMessage): Promise<void> {
    await this.addMessages([message]);
  }

  async addUserMessage(message: string): Promise<void> {
    await this.addMessage(new HumanMessage(message));
  }

  async addAIMessage(message: string): Promise<void> {
    await this.addMessage(new AIMessage(message));
  }

  /** 首条用户消息时，用前 5 字更新默认标题 */
  private async maybeSetTitleFromFirstUserMessage(content: string): Promise<void> {
    const session = await prisma.ai_chat_sessions.findFirst({
      where: { id: this.sessionId, user_id: this.userId },
      select: { title: true },
    });
    if (!session || session.title !== '新对话') return;

    const existingUsers = await prisma.ai_chat_messages.count({
      where: { session_id: this.sessionId, role: 'user' },
    });
    if (existingUsers > 0) return;

    const chars = [...content.trim()];
    const title = chars.slice(0, 5).join('') || '新对话';
    await prisma.ai_chat_sessions.update({
      where: { id: this.sessionId },
      data: { title },
    });
  }

  /** 批量写入消息 */
  async addMessages(messages: BaseMessage[]): Promise<void> {
    if (messages.length === 0) return;

    for (const msg of messages) {
      const role = messageToRole(msg);
      const content = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
      if (role === 'user') {
        await this.maybeSetTitleFromFirstUserMessage(content);
      }
      await prisma.ai_chat_messages.create({
        data: {
          id: uuidv4(),
          session_id: this.sessionId,
          role,
          content,
        },
      });
    }

    await prisma.ai_chat_sessions.update({
      where: { id: this.sessionId },
      data: { updated_at: new Date() },
    });
  }

  /** 清空会话消息 */
  async clear(): Promise<void> {
    await prisma.ai_chat_messages.deleteMany({
      where: { session_id: this.sessionId },
    });
  }
}
