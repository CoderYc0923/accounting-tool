/**
 * SemanticMatcher — L2 级联语义匹配（类目 + 意图）
 */
import type { Document } from '@langchain/core/documents';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import {
  buildCategoryTree,
  type CategoryMatchResult,
  type CategoryRow,
  type CategoryType,
} from '../langchain/categoryMatcher.js';
import { extractDayPartFromText } from '../parse/temporalContext.js';
import { getVectorStore, isChromaAvailable, RAG_COLLECTIONS } from '../langchain/rag/vectorStore.js';
import { createPlatformEmbeddings } from '../langchain/rag/embeddings.js';
import { isConfidentSemanticScore } from './thresholds.js';
import type { SemanticCategoryMatch, SemanticIntentMatch } from './types.js';

const MEAL_LEAVES = new Set(['早餐', '午餐', '晚餐']);

export function isSemanticMatcherEnabled(): boolean {
  return env.aiSemanticMatcher;
}

type ScoredHit = {
  score: number;
  categoryName?: string;
  parentCategoryName?: string;
  phrase: string;
  kind?: string;
  userId?: string;
  categoryType?: string;
};

function metadataFromDoc(doc: Document, score: number): ScoredHit {
  const m = doc.metadata as Record<string, string>;
  return {
    score,
    categoryName: m.categoryName,
    parentCategoryName: m.parentCategoryName || undefined,
    phrase: m.phrase ?? doc.pageContent,
    kind: m.kind,
    userId: m.userId || undefined,
    categoryType: m.categoryType || undefined,
  };
}

function filterCategoryHits(hits: ScoredHit[], userId: string, typeHint?: CategoryType): ScoredHit[] {
  return hits.filter((h) => {
    if (!h.categoryName) return false;
    if (h.userId && h.userId !== userId) return false;
    if (typeHint && h.categoryType && h.categoryType !== typeHint) return false;
    return true;
  });
}

function pickMealLeafByTime(text: string, refTime: Date, candidates: ScoredHit[]): ScoredHit | null {
  const mealHits = candidates.filter((c) => c.categoryName && MEAL_LEAVES.has(c.categoryName));
  if (mealHits.length <= 1) return mealHits[0] ?? null;
  const part = extractDayPartFromText(text);
  const hour = refTime.getHours();
  let preferred: string[] = [];
  if (part === 'morning') preferred = ['早餐'];
  else if (part === 'noon' || part === 'afternoon') preferred = ['午餐'];
  else if (part === 'evening' || part === 'night') preferred = ['晚餐'];
  else if (hour < 10) preferred = ['早餐'];
  else if (hour < 15) preferred = ['午餐'];
  else preferred = ['晚餐'];
  for (const name of preferred) {
    const hit = mealHits.find((h) => h.categoryName === name);
    if (hit) return hit;
  }
  return mealHits[0];
}

async function similaritySearch(collection: string, query: string, k = 8): Promise<ScoredHit[]> {
  const store = await getVectorStore(collection);
  if (!store) return [];
  try {
    const pairs = await store.similaritySearchWithScore(query, k);
    return pairs.map(([doc, score]) => metadataFromDoc(doc, score));
  } catch (err) {
    logger.warn({ err, collection }, 'semantic_similarity_search_failed');
    return [];
  }
}

export async function matchCategory(
  userId: string,
  text: string,
  categories: CategoryRow[],
  typeHint?: CategoryType,
  refTime: Date = new Date()
): Promise<SemanticCategoryMatch | null> {
  if (!isSemanticMatcherEnabled()) return null;
  if (!(await isChromaAvailable()) || !createPlatformEmbeddings()) return null;

  const rawHits = await similaritySearch(RAG_COLLECTIONS.CATEGORY_SEMANTICS, text, 10);
  const hits = filterCategoryHits(rawHits, userId, typeHint);
  if (hits.length === 0) return null;

  const top = hits[0];
  const second = hits[1];
  if (!isConfidentSemanticScore(top.score, second?.score)) return null;

  let chosen = top;
  const mealCandidates = hits.filter((h) => h.categoryName && MEAL_LEAVES.has(h.categoryName));
  if (mealCandidates.length > 1 && mealCandidates.some((m) => m.score >= top.score - 0.08)) {
    const byTime = pickMealLeafByTime(text, refTime, mealCandidates);
    if (byTime) chosen = byTime;
  }

  const cat = categories.find((c) => c.name === chosen.categoryName);
  if (!cat) return null;

  const tree = buildCategoryTree(categories);
  const parent = cat.parent_id ? tree.byId.get(cat.parent_id) : undefined;

  return {
    categoryId: cat.id,
    categoryName: cat.name,
    parentCategoryName: parent?.name,
    score: chosen.score,
    matchedPhrase: chosen.phrase,
    matchSource: 'semantic_embedding',
  };
}

export async function matchIntent(text: string): Promise<SemanticIntentMatch | null> {
  if (!isSemanticMatcherEnabled()) return null;
  if (!(await isChromaAvailable()) || !createPlatformEmbeddings()) return null;

  const hits = await similaritySearch(RAG_COLLECTIONS.INTENT_EXEMPLARS, text, 6);
  if (hits.length === 0 || !hits[0].kind) return null;

  const top = hits[0];
  const second = hits[1];
  if (!isConfidentSemanticScore(top.score, second?.score)) return null;

  const kind = top.kind === 'spending_query' ? 'spending_query' : 'record';
  return {
    kind,
    confidence: top.score >= 0.85 ? 'high' : 'medium',
    score: top.score,
    matchedPhrase: top.phrase,
  };
}

export function semanticToCategoryMatchResult(semantic: SemanticCategoryMatch): CategoryMatchResult {
  return {
    categoryId: semantic.categoryId,
    categoryName: semantic.categoryName,
    parentCategoryName: semantic.parentCategoryName,
    matchSource: 'semantic_embedding',
    matchLevel: 'leaf',
  };
}
