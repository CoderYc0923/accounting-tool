/**
 * parseAgent — LangChain Chain + StructuredOutput
 * 职责：自然语言记账解析；编排 parsePipeline + 学习规则 + L2 语义 + LLM 兜底
 */
import { StructuredOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import prisma from '../../../config/db.js';
import {
  buildCategoryTree,
  buildPromptCategoryHierarchy,
  matchCategoryFromText,
  resolveToLeafCategory,
  type CategoryMatchResult,
  type CategoryRow,
  type MatchSource,
} from '../categoryMatcher.js';
import {
  assembleParseResult,
  createParseContext,
  getCategoryReferenceTime,
  type ParsedTransactionResult,
} from '../../parse/parsePipeline.js';
import {
  matchCategory,
  semanticToCategoryMatchResult,
} from '../../semantic/semanticMatcher.js';
import { createChatModelForUser } from '../models/modelFactory.js';
import { parsePrompt } from '../prompts/parse.js';
import { logger } from '../../../utils/logger.js';

export type { ParsedTransactionResult };
export type ParsedTransaction = ParsedTransactionResult;

const outputSchema = z.object({
  amount: z.number(),
  categoryName: z.string(),
  type: z.enum(['expense', 'income']),
  note: z.string(),
});

const parser = StructuredOutputParser.fromZodSchema(outputSchema);

async function loadUserCategories(userId: string): Promise<CategoryRow[]> {
  return prisma.categories.findMany({
    where: { OR: [{ is_system: true }, { user_id: userId }] },
    select: { id: true, name: true, type: true, parent_id: true },
  }) as Promise<CategoryRow[]>;
}

async function matchLearningRule(userId: string, text: string): Promise<CategoryRow | null> {
  const rules = await prisma.ai_learning_rules.findMany({
    where: { user_id: userId, enabled: true },
    orderBy: { hit_count: 'desc' },
    select: { keyword: true, category_id: true, id: true },
  });
  for (const rule of rules) {
    if (text.includes(rule.keyword)) {
      await prisma.ai_learning_rules.update({
        where: { id: rule.id },
        data: { hit_count: { increment: 1 } },
      });
      return prisma.categories.findUnique({
        where: { id: rule.category_id },
        select: { id: true, name: true, type: true, parent_id: true },
      }) as Promise<CategoryRow | null>;
    }
  }
  return null;
}

function applyCategoryMatch(
  ctx: ReturnType<typeof createParseContext>,
  categories: CategoryRow[],
  candidate: CategoryRow | null,
  source: MatchSource,
  typeOverride?: 'expense' | 'income'
): CategoryMatchResult | null {
  const tree = buildCategoryTree(categories);
  const refTime = getCategoryReferenceTime(ctx);
  const type = typeOverride ?? ctx.type;

  if (candidate) {
    const resolved = resolveToLeafCategory(candidate, ctx.text, tree, refTime, source);
    if (resolved) return resolved;
  }
  return matchCategoryFromText(ctx.text, categories, refTime, type);
}

async function trySemanticCategoryMatch(
  userId: string,
  ctx: ReturnType<typeof createParseContext>,
  categories: CategoryRow[]
): Promise<CategoryMatchResult | null> {
  const refTime = getCategoryReferenceTime(ctx);
  const semantic = await matchCategory(userId, ctx.text, categories, ctx.type, refTime);
  if (!semantic) return null;
  return semanticToCategoryMatchResult(semantic);
}

/**
 * 解析用户记账文本
 * 优先级：Temporal+Amount → 学习规则 → L1 categoryMatcher → L2 SemanticMatcher → LLM
 */
export async function runParseAgent(userId: string, text: string): Promise<ParsedTransactionResult> {
  const ctx = createParseContext(text);
  const categories = await loadUserCategories(userId);
  const refTime = getCategoryReferenceTime(ctx);

  const learned = await matchLearningRule(userId, text);
  if (learned) {
    const match = applyCategoryMatch(ctx, categories, learned, 'learning_rule');
    return assembleParseResult(ctx, match);
  }

  const strongMatch = matchCategoryFromText(ctx.text, categories, refTime, ctx.type);
  if (strongMatch && strongMatch.matchSource !== 'default_leaf') {
    return assembleParseResult(ctx, strongMatch);
  }

  const semanticMatch = await trySemanticCategoryMatch(userId, ctx, categories);
  if (semanticMatch) {
    return assembleParseResult(ctx, semanticMatch);
  }

  const { model } = await createChatModelForUser(userId);
  if (!model) {
    return assembleParseResult(ctx, strongMatch);
  }

  try {
    const categoryList = buildPromptCategoryHierarchy(categories);
    const chain = RunnableSequence.from([parsePrompt, model, parser]);
    const parsed = await chain.invoke({ input: text, categoryList });

    const llmCandidate =
      categories.find((c) => c.name === parsed.categoryName) ??
      categories.find((c) => c.name.includes(parsed.categoryName)) ??
      null;

    let match =
      applyCategoryMatch(ctx, categories, llmCandidate, 'llm', parsed.type) ??
      matchCategoryFromText(ctx.text, categories, refTime, parsed.type);

    return assembleParseResult(ctx, match, parsed.amount);
  } catch (err) {
    logger.warn({ err, userId }, 'parseAgent LLM 解析失败，降级 categoryMatcher');
    return assembleParseResult(ctx, strongMatch);
  }
}
