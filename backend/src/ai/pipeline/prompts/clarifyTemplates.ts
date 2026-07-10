/**
 * clarifyTemplates — 澄清话术模板
 */
import type { ResolvedContext } from '../types.js';

export function clarifyExpiredTopic(resolved: ResolvedContext, category?: string): string {
  const cat = category ?? resolved.inheritedCategory ?? '该类别';
  return `上次聊的消费分析已有一段时间了。您是想查${cat}的账单明细，还是记一笔${cat}？`;
}

export function clarifyDetailVsRecord(category?: string): string {
  const cat = category ?? '这类';
  return `您是想罗列${cat}账单明细，还是记一笔？`;
}

export function clarifyMissingPeriod(category?: string): string {
  const cat = category ? `${category}` : '账单';
  return `请问要查哪个时间段的${cat}明细？例如：本月、上月或上周。`;
}

export function pickClarifyReply(message: string, resolved: ResolvedContext): string {
  if (resolved.topicExpired && resolved.isFollowUp) {
    return clarifyExpiredTopic(resolved, resolved.inheritedCategory);
  }
  if (resolved.inheritedCategory) {
    return clarifyDetailVsRecord(resolved.inheritedCategory);
  }
  return clarifyDetailVsRecord(extractCategoryHint(message));
}

function extractCategoryHint(message: string): string | undefined {
  const m = message.match(/午餐|晚餐|早餐|餐饮|交通|购物/);
  return m?.[0];
}
