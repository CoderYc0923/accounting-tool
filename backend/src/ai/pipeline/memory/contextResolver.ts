/**
 * contextResolver — 规则链解析 ResolvedContext
 */
import { detectSpendingQueryIntent, DETAIL_HINT } from '../../langchain/spendingQueryIntent.js';
import { detectMessageIntent } from '../../parse/messageIntent.js';
import type { ConversationState, LastTopic } from '../../kernel/types.js';
import type { ResolvedContext } from '../types.js';
import type { PipelineEntry } from '../types.js';
import { detectFollowUp, hasDetailFollowUp } from './followUpDetector.js';
import { isTopicExpired } from './topicExpiry.js';
import { getUserTextsFromMessages } from './loaders/messageLoader.js';
import type { BaseMessage } from '@langchain/core/messages';

const CATEGORY_ALIASES: Record<string, string> = {
  早饭: '早餐',
  早饭儿: '早餐',
  午饭: '午餐',
  中饭: '午餐',
  晚饭: '晚餐',
  夜宵: '晚餐',
};

const CATEGORY_KEYWORDS = [
  '早餐',
  '午餐',
  '晚餐',
  '餐饮',
  '交通',
  '购物',
  '娱乐',
  '医疗',
  '教育',
  '宠物',
  '日用品',
  '打车',
  '地铁',
  '公交',
];

const ANALYSIS_HINT = /分析|结构|占比|排名|各项|分类|明细|消费情况|花费情况/;

function isSpendingTopicIntent(intent?: LastTopic['intent']): boolean {
  return (
    intent === 'spending_analysis' ||
    intent === 'spending_query' ||
    intent === 'spending_detail'
  );
}

export function extractCategoryFromMessage(message: string): string | undefined {
  const text = message.trim();
  for (const [alias, canonical] of Object.entries(CATEGORY_ALIASES)) {
    if (text.includes(alias)) return canonical;
  }
  for (const kw of CATEGORY_KEYWORDS) {
    if (text.includes(kw)) return kw;
  }
  return undefined;
}

function inferLastTopicFromText(text: string): LastTopic | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;

  const spendingQuery = detectSpendingQueryIntent(trimmed);
  if (spendingQuery) {
    return {
      intent: ANALYSIS_HINT.test(trimmed) ? 'spending_analysis' : 'spending_query',
      relativePeriod: spendingQuery.relativePeriod,
      month: spendingQuery.month,
      year: spendingQuery.year,
      category: extractCategoryFromMessage(trimmed),
      updatedAt: new Date().toISOString(),
    };
  }

  const msgIntent = detectMessageIntent(trimmed);
  if (msgIntent.kind === 'spending_query' && msgIntent.spendingQuery) {
    const sq = msgIntent.spendingQuery;
    return {
      intent: ANALYSIS_HINT.test(trimmed) ? 'spending_analysis' : 'spending_query',
      relativePeriod: sq.relativePeriod,
      month: sq.month,
      year: sq.year,
      updatedAt: new Date().toISOString(),
    };
  }

  if (ANALYSIS_HINT.test(trimmed) && /本月|这个月|上月|上周|今天|本周/.test(trimmed)) {
    const sq = detectSpendingQueryIntent(trimmed) ?? {
      kind: 'spending_total' as const,
      relativePeriod: /上月/.test(trimmed)
        ? 'last_month'
        : /上周/.test(trimmed)
          ? 'last_week'
          : /今天|今日/.test(trimmed)
            ? 'today'
            : 'this_month',
      type: 'expense' as const,
    };
    return {
      intent: 'spending_analysis',
      relativePeriod: sq.relativePeriod,
      month: sq.month,
      year: sq.year,
      updatedAt: new Date().toISOString(),
    };
  }

  return undefined;
}

function rebuildLastTopicFromMessages(messages: BaseMessage[]): LastTopic | undefined {
  const userTexts = getUserTextsFromMessages(messages, 5);
  for (let i = userTexts.length - 1; i >= 0; i--) {
    const inferred = inferLastTopicFromText(userTexts[i]);
    if (inferred) return inferred;
  }
  return undefined;
}

export function resolveContextFields(
  message: string,
  state: ConversationState,
  recentMessages: BaseMessage[],
  entry: PipelineEntry
): Omit<ResolvedContext, 'sessionId' | 'entry' | 'recentMessages'> {
  if (entry === 'quick_ask') {
    return {
      lastTopic: undefined,
      isFollowUp: false,
      isAmbiguous: false,
      topicExpired: false,
      rollingSummary: state.rollingSummary,
    };
  }

  const isFollowUp = detectFollowUp(message);
  let lastTopic = state.lastTopic ?? rebuildLastTopicFromMessages(recentMessages);
  const topicExpired = isTopicExpired(lastTopic);
  const categoryFromMessage = extractCategoryFromMessage(message);
  const hasDetailHint = DETAIL_HINT.test(message);

  let inheritedPeriod: ResolvedContext['inheritedPeriod'];
  let inheritedCategory: string | undefined;
  let isAmbiguous = false;

  if (lastTopic && !topicExpired) {
    inheritedPeriod = {
      relativePeriod: lastTopic.relativePeriod,
      month: lastTopic.month,
      year: lastTopic.year,
    };
    inheritedCategory = categoryFromMessage ?? lastTopic.category;
  } else if (lastTopic && topicExpired && isFollowUp) {
    isAmbiguous = true;
  }

  if (isFollowUp && hasDetailHint && !topicExpired && lastTopic && isSpendingTopicIntent(lastTopic.intent)) {
    inheritedCategory = categoryFromMessage ?? lastTopic.category;
    if (!inheritedCategory && hasDetailFollowUp(message)) {
      isAmbiguous = true;
    }
  }

  if (isFollowUp && hasDetailHint && !lastTopic) {
    isAmbiguous = true;
  }

  if (hasDetailHint && categoryFromMessage && !lastTopic && !inferLastTopicFromText(message)) {
    isAmbiguous = true;
  }

  return {
    lastTopic,
    isFollowUp,
    isAmbiguous,
    topicExpired,
    rollingSummary: state.rollingSummary,
    inheritedPeriod,
    inheritedCategory,
  };
}
