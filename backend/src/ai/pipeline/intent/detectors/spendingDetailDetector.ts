/**
 * spendingDetailDetector — 明细跟进意图
 */
import { DETAIL_HINT } from '../../../langchain/spendingQueryIntent.js';
import type { ResolvedContext } from '../../types.js';
import type { RoutedIntent, SpendingDetailParams } from '../../../kernel/types.js';
import { extractCategoryFromMessage } from '../../memory/contextResolver.js';

function isSpendingTopic(resolved: ResolvedContext): boolean {
  const intent = resolved.lastTopic?.intent;
  return (
    intent === 'spending_analysis' ||
    intent === 'spending_query' ||
    intent === 'spending_detail'
  );
}

function buildDetailParams(resolved: ResolvedContext, message: string): SpendingDetailParams | null {
  const categoryName = resolved.inheritedCategory ?? extractCategoryFromMessage(message);
  const period = resolved.inheritedPeriod ?? resolved.lastTopic;

  if (!period?.relativePeriod && !period?.month && !period?.year) {
    return null;
  }

  return {
    relativePeriod: period.relativePeriod ?? resolved.lastTopic?.relativePeriod,
    month: period.month ?? resolved.lastTopic?.month,
    year: period.year ?? resolved.lastTopic?.year,
    categoryName,
    type: 'expense',
  };
}

export function detectSpendingDetailIntent(
  message: string,
  resolved: ResolvedContext
): RoutedIntent | null {
  if (!DETAIL_HINT.test(message.trim())) return null;
  if (resolved.topicExpired && resolved.isFollowUp) return null;
  if (!resolved.isFollowUp && !isSpendingTopic(resolved)) return null;

  const hasContext =
    isSpendingTopic(resolved) ||
    (resolved.isFollowUp && (resolved.inheritedPeriod || resolved.lastTopic));

  if (!hasContext) return null;

  const params = buildDetailParams(resolved, message);
  if (!params) return null;

  return {
    kind: 'spending_detail',
    confidence: 'high',
    sourceText: message,
    spendingDetail: params,
  };
}

export function shouldSuppressRecord(message: string, resolved?: ResolvedContext): boolean {
  if (!resolved) return false;
  if (!DETAIL_HINT.test(message) && !resolved.isFollowUp) return false;
  if (resolved.isFollowUp && isSpendingTopic(resolved) && !resolved.topicExpired) return true;
  if (DETAIL_HINT.test(message) && isSpendingTopic(resolved) && !resolved.topicExpired) return true;
  return false;
}
