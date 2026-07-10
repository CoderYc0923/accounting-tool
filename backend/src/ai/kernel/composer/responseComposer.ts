/**
 * ResponseComposer — 模板组织回复；可选 LLM 润色（失败回退模板）
 */
import { env } from '../../../config/env.js';
import { createChatModelForUser } from '../../langchain/models/modelFactory.js';
import { formatPendingSummary } from '../session/conversationState.js';
import type { ExecutionResult } from '../types.js';

export function composeReply(results: ExecutionResult[], pendingReminder?: string): string {
  return composePlanReply(results, pendingReminder, false);
}

/** 多段 ExecutionPlan 结果拼接 */
export function composePlanReply(
  results: ExecutionResult[],
  pendingReminder?: string,
  isMulti = false
): string {
  const parts: string[] = [];
  const successRecords: string[] = [];

  for (const r of results) {
    if (r.meta?.generalReply) {
      parts.push(r.meta.generalReply);
      continue;
    }

    if (r.meta?.clarifyReply) {
      parts.push(r.meta.clarifyReply);
      continue;
    }

    if (r.meta?.spendingDetailReply) {
      parts.push(r.meta.spendingDetailReply);
      continue;
    }

    if (r.meta?.spendingSummaryReply) {
      parts.push(r.meta.spendingSummaryReply);
      continue;
    }

    if (r.meta?.previewExpired) {
      parts.push('预览已过期，请重新描述要执行的操作。');
      continue;
    }

    if (r.gateDecision === 'slot_fill') {
      parts.push(slotFillMessage(r));
      continue;
    }

    if (r.gateDecision === 'preview' && r.preview) {
      const summary = formatPendingSummary(r.preview);
      const actionLabel = previewActionLabel(r.action);
      if (isMulti) {
        parts.push(`已识别待确认：${actionLabel} ${summary}`);
      } else {
        parts.push(`请确认是否${actionLabel}：${summary}。回复「确认」执行，或「取消」放弃。`);
      }
      continue;
    }

    if (r.success && r.action === 'transaction_created' && r.data) {
      const line = `已记录：${r.data.transactionDate} ¥${r.data.amount} · ${r.data.categoryName}`;
      successRecords.push(line);
      if (!isMulti) parts.push(line);
      continue;
    }

    if (r.success && r.action === 'transaction_deleted') {
      parts.push('已删除该笔账单。');
      continue;
    }

    if (r.success && r.action === 'transaction_updated') {
      parts.push('已更新账单。');
      continue;
    }

    if (r.success && r.action === 'category_deleted' && r.data) {
      parts.push(`已删除类目「${r.data.name}」。`);
      continue;
    }

    if (r.success && (r.action === 'budget_set' || r.action === 'budget_applied')) {
      parts.push('预算已设置。');
      continue;
    }

    if (r.success && r.action === 'category_created' && r.data) {
      parts.push(`已创建类目「${r.data.name}」。`);
      continue;
    }

    if (r.error === 'no_pending') {
      parts.push('当前没有待确认的操作。');
      continue;
    }

    if (r.error === 'pending_blocks_new_record') {
      parts.push('您还有待确认的操作，请先回复「确认」或「取消」。');
      continue;
    }

    if (r.error === 'unrecognized_segment') {
      continue;
    }

    if (r.error && r.gateDecision === 'rejected') {
      parts.push(r.error);
      continue;
    }
  }

  if (isMulti && successRecords.length > 0) {
    if (successRecords.length === 1) {
      parts.unshift(successRecords[0]);
    } else {
      parts.unshift(`已记录 ${successRecords.length} 笔：\n${successRecords.join('\n')}`);
    }
  }

  if (
    results.length === 1 &&
    results[0].gateDecision === 'executed' &&
    !results[0].action &&
    !results[0].meta?.spendingSummaryReply &&
    !results[0].meta?.spendingDetailReply &&
    !results[0].meta?.clarifyReply &&
    !results[0].meta?.generalReply
  ) {
    parts.push('已取消待确认操作。');
  }

  if (pendingReminder) {
    parts.push(pendingReminder);
  }

  if (parts.length === 0) {
    return '好的，请问还有什么可以帮您？';
  }

  return parts.join('\n');
}

function slotFillMessage(r: ExecutionResult): string {
  if (r.missing?.includes('amount')) {
    return '请问具体金额是多少？';
  }
  if (r.missing?.includes('category') || r.missing?.includes('categoryName')) {
    return '请问这笔是什么类型的消费？';
  }
  if (r.missing?.includes('name')) {
    return '请问类目名称是什么？是支出还是收入？';
  }
  if (r.missing?.includes('searchHint')) {
    return '请说明要操作哪笔账单（金额、类目或备注）。';
  }
  return '请补充更多信息。';
}

function previewActionLabel(action?: ExecutionResult['action']): string {
  switch (action) {
    case 'transaction_created':
      return '记账';
    case 'transaction_deleted':
      return '删除账单';
    case 'transaction_updated':
      return '修改账单';
    case 'category_deleted':
      return '删除类目';
    case 'category_created':
      return '创建类目';
    case 'budget_set':
    case 'budget_applied':
      return '设置预算';
    default:
      return '执行';
  }
}

/** 可选 LLM 润色：不得改变金额、日期、类目等事实 */
export async function composeReplyWithPolish(
  userId: string,
  templateReply: string,
  results: ExecutionResult[]
): Promise<string> {
  if (!env.aiComposerPolish || !templateReply.trim()) {
    return templateReply;
  }

  const { model } = await createChatModelForUser(userId, { forcePlatform: true });
  if (!model) return templateReply;

  const facts = JSON.stringify(
    results.map((r) => ({
      action: r.action,
      data: r.data,
      preview: r.preview,
      gateDecision: r.gateDecision,
    }))
  );

  const prompt = `将以下助手回复润色为自然中文，要求：
1. 不得改变任何金额、日期、类目名称
2. 不得添加未提及的操作
3. 保持简洁友好
4. 只输出润色后的正文，不要解释

事实数据：${facts}
模板回复：${templateReply}`;

  try {
    const response = await model.invoke(prompt);
    const content = typeof response.content === 'string' ? response.content.trim() : '';
    return content.length > 0 ? content : templateReply;
  } catch {
    return templateReply;
  }
}
