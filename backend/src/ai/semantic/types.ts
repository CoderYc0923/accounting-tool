/**
 * 级联语义层 — 共享类型
 */
import type { CategoryType } from '../langchain/categoryMatcher.js';

export type CategorySemanticSource =
  | 'keyword'
  | 'exemplar'
  | 'learning_rule'
  | 'learned_phrase';

export interface CategorySemanticMetadata {
  categoryName: string;
  categoryId?: string;
  parentCategoryName?: string;
  phrase: string;
  source: CategorySemanticSource;
  userId?: string;
  categoryType?: CategoryType;
}

export interface SemanticCategoryMatch {
  categoryId: string;
  categoryName: string;
  parentCategoryName?: string;
  score: number;
  matchedPhrase: string;
  matchSource: 'semantic_embedding';
}

export type SemanticIntentKind = 'record' | 'spending_query';

export interface SemanticIntentMatch {
  kind: SemanticIntentKind;
  confidence: 'medium' | 'high';
  score: number;
  matchedPhrase: string;
}

export type SemanticLearnTrigger = 'llm' | 'preview_confirmed' | 'learn_keyword';
