/**
 * 语义学习闭环 — 落库后异步写入 category_semantics + ai_learning_rules
 */
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { addLearningRule } from '../../services/aiService.js';
import { upsertCategorySemantic } from './categorySemanticStore.js';
import { extractLearnablePhrase } from './phraseExtractor.js';
import type { SemanticLearnTrigger } from './types.js';
import type { MatchSource } from '../langchain/categoryMatcher.js';

const dailyLearnCount = new Map<string, { date: string; count: number }>();

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function canLearnMoreToday(userId: string): boolean {
  const max = env.aiSemanticLearnDailyMax;
  if (max <= 0) return false;
  const entry = dailyLearnCount.get(userId);
  const today = todayKey();
  if (!entry || entry.date !== today) return true;
  return entry.count < max;
}

function bumpLearnCount(userId: string): void {
  const today = todayKey();
  const entry = dailyLearnCount.get(userId);
  if (!entry || entry.date !== today) {
    dailyLearnCount.set(userId, { date: today, count: 1 });
  } else {
    entry.count += 1;
  }
}

export interface LearnSemanticInput {
  userId: string;
  text: string;
  categoryId: string;
  categoryName: string;
  parentCategoryName?: string;
  matchSource?: MatchSource;
  trigger: SemanticLearnTrigger;
  note?: string;
}

export function shouldLearnSemanticPhrase(input: LearnSemanticInput): boolean {
  if (input.matchSource === 'semantic_embedding' || input.matchSource === 'learning_rule') {
    return false;
  }
  if (input.matchSource === 'leaf_keyword' || input.matchSource === 'leaf_time') {
    return false;
  }
  if (input.trigger === 'preview_confirmed') return true;
  if (input.trigger === 'llm' && input.matchSource === 'llm') return true;
  if (input.trigger === 'learn_keyword') return true;
  return false;
}

async function learnSemanticPhrase(input: LearnSemanticInput): Promise<void> {
  if (!shouldLearnSemanticPhrase(input)) return;

  const phrase = extractLearnablePhrase(input.text, input.note);
  if (!phrase) return;

  if (!canLearnMoreToday(input.userId)) {
    logger.info({ userId: input.userId }, 'semantic_learn_daily_limit');
    await addLearningRule(input.userId, phrase, input.categoryId).catch(() => {});
    return;
  }

  try {
    await addLearningRule(input.userId, phrase, input.categoryId);
    const ok = await upsertCategorySemantic({
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      parentCategoryName: input.parentCategoryName,
      phrase,
      source: 'learned_phrase',
      userId: input.userId,
    });
    if (ok) bumpLearnCount(input.userId);
  } catch (err) {
    logger.warn({ err, userId: input.userId }, 'semantic_learn_failed');
    await addLearningRule(input.userId, phrase, input.categoryId).catch(() => {});
  }
}

export function maybeLearnSemanticPhrase(input: LearnSemanticInput): void {
  setImmediate(() => {
    learnSemanticPhrase(input).catch((err) => {
      logger.warn({ err, userId: input.userId }, 'semantic_learn_async_failed');
    });
  });
}

export async function syncLearningRuleToSemantic(
  userId: string,
  keyword: string,
  categoryId: string,
  categoryName: string,
  parentCategoryName?: string
): Promise<void> {
  const phrase = extractLearnablePhrase(keyword, keyword) ?? keyword.trim();
  if (phrase.length < 2) return;
  await upsertCategorySemantic({
    userId,
    categoryId,
    categoryName,
    parentCategoryName,
    phrase,
    source: 'learning_rule',
  });
}

export async function removeLearningRuleFromSemantic(
  userId: string,
  categoryName: string,
  keyword: string
): Promise<void> {
  const { deleteCategorySemantic } = await import('./categorySemanticStore.js');
  const phrase = extractLearnablePhrase(keyword, keyword) ?? keyword.trim();
  await deleteCategorySemantic(userId, categoryName, phrase);
}
