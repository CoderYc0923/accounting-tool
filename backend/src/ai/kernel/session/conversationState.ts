/**
 * ConversationState — 跨轮槽位与 pending（DB context_json + 内存缓存）
 */
import prisma from '../../../config/db.js';
import { env } from '../../../config/env.js';
import type { ConversationState, LastTopic, PendingAction } from '../types.js';

const stateBySession = new Map<string, ConversationState>();

function isEmptyState(state: ConversationState): boolean {
  return (
    !state.pending &&
    !state.slotFill &&
    !state.lastTopic &&
    !state.rollingSummary &&
    !state.lastPlan
  );
}

export function parseContextJson(raw: unknown): ConversationState {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const state: ConversationState = {};
  if (obj.slotFill && typeof obj.slotFill === 'object') {
    state.slotFill = obj.slotFill as ConversationState['slotFill'];
  }
  if (obj.pending && typeof obj.pending === 'object') {
    const p = obj.pending as PendingAction;
    if (p.action && p.preview && p.createdAt && p.expiresAt) {
      state.pending = p;
    }
  }
  if (obj.lastTopic && typeof obj.lastTopic === 'object') {
    const lt = obj.lastTopic as LastTopic;
    if (lt.intent && lt.updatedAt) {
      state.lastTopic = lt;
    }
  }
  if (typeof obj.rollingSummary === 'string' && obj.rollingSummary.trim()) {
    state.rollingSummary = obj.rollingSummary.trim();
  }
  if (typeof obj.rollingSummaryUpTo === 'string') {
    state.rollingSummaryUpTo = obj.rollingSummaryUpTo;
  }
  if (obj.lastPlan && typeof obj.lastPlan === 'object') {
    const lp = obj.lastPlan as ConversationState['lastPlan'];
    if (lp?.mode && lp.updatedAt) {
      state.lastPlan = lp;
    }
  }
  return state;
}

export async function loadConversationState(sessionId: string): Promise<ConversationState> {
  if (stateBySession.has(sessionId)) {
    return stateBySession.get(sessionId)!;
  }

  if (env.nodeEnv === 'test') {
    return {};
  }

  try {
    const row = await prisma.ai_chat_sessions.findUnique({
      where: { id: sessionId },
      select: { context_json: true },
    });
    const state = parseContextJson(row?.context_json);
    if (!isEmptyState(state)) {
      stateBySession.set(sessionId, state);
    }
    return state;
  } catch {
    return {};
  }
}

export async function saveConversationState(sessionId: string, state: ConversationState): Promise<void> {
  if (isEmptyState(state)) {
    stateBySession.delete(sessionId);
  } else {
    stateBySession.set(sessionId, state);
  }

  if (env.nodeEnv === 'test') {
    return;
  }

  try {
    const contextJson = isEmptyState(state) ? undefined : (state as object);
    await prisma.ai_chat_sessions.update({
      where: { id: sessionId },
      data: { context_json: contextJson },
    });
  } catch {
    /* session 可能尚未创建，忽略 */
  }
}

export function clearPending(state: ConversationState): ConversationState {
  const next = { ...state };
  delete next.pending;
  return next;
}

export function isPendingExpired(pending: PendingAction, now = new Date()): boolean {
  return new Date(pending.expiresAt).getTime() <= now.getTime();
}

export function createPending(
  action: PendingAction['action'],
  preview: Record<string, unknown>,
  now = new Date()
): PendingAction {
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + env.aiPendingTtlMinutes * 60_000).toISOString();
  return { action, preview, createdAt, expiresAt };
}

/** 清理过期 pending */
export function pruneExpiredPending(state: ConversationState, now = new Date()): ConversationState {
  if (state.pending && isPendingExpired(state.pending, now)) {
    return clearPending(state);
  }
  return state;
}

export function formatPendingSummary(preview: Record<string, unknown>): string {
  if (preview.candidates && Array.isArray(preview.candidates)) {
    return '多笔候选账单，请补充更具体信息';
  }
  if (preview.name && !preview.amount) {
    return `删除类目「${preview.name}」`;
  }
  if (preview.kind === 'category' && preview.categoryName) {
    return `设置「${preview.categoryName}」预算 ¥${preview.amount}`;
  }
  if (preview.totalAmount || preview.categoryBudgets) {
    const total = preview.totalAmount ? `总预算 ¥${preview.totalAmount}` : '';
    const cats = Array.isArray(preview.categoryBudgets)
      ? (preview.categoryBudgets as Array<{ categoryName: string; amount: number }>)
          .map((c) => `${c.categoryName} ¥${c.amount}`)
          .join('、')
      : '';
    return [total, cats].filter(Boolean).join('；') || '预算设置';
  }
  if (preview.newAmount !== undefined || preview.newNote !== undefined) {
    const amount = preview.newAmount ?? preview.amount;
    const category = preview.categoryName ?? '账单';
    return `修改 ${category} ¥${amount}`;
  }
  const amount = preview.amount;
  const category = preview.categoryName ?? preview.name ?? '未分类';
  const date = preview.transactionDate ?? '';
  const type = preview.type === 'income' ? '收入' : preview.amount !== undefined ? '支出' : '';
  if (amount !== undefined) {
    return `${date} ${type} ¥${amount} · ${category}`.trim();
  }
  return String(category);
}

/** 测试用：清空内存 store */
export function resetConversationStateStore(): void {
  stateBySession.clear();
}
