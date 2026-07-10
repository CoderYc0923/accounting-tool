/**
 * 系统类目语义离线索引 — LEAF_CATEGORY_MATCH + semanticExemplars
 */
import type { Document } from '@langchain/core/documents';
import {
  LEAF_CATEGORY_MATCH,
  SYSTEM_CATEGORIES,
  type LeafCategoryMatchConfig,
} from '../../config/categories.js';
import { buildCategorySemanticDocument } from './categorySemanticStore.js';
import type { CategorySemanticMetadata } from './types.js';

function parentNameForLeaf(leafName: string): string | undefined {
  for (const group of SYSTEM_CATEGORIES) {
    if (group.children.includes(leafName)) return group.name;
  }
  return undefined;
}

function entriesForLeaf(
  leafName: string,
  cfg: LeafCategoryMatchConfig
): CategorySemanticMetadata[] {
  const parentCategoryName = parentNameForLeaf(leafName);
  const group = SYSTEM_CATEGORIES.find((g) => g.children.includes(leafName));
  const categoryType = group?.type;
  const seen = new Set<string>();
  const out: CategorySemanticMetadata[] = [];

  const add = (phrase: string, source: CategorySemanticMetadata['source']) => {
    const key = phrase.trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({
      categoryName: leafName,
      parentCategoryName,
      phrase: key,
      source,
      categoryType,
    });
  };

  for (const kw of cfg.keywords) add(kw, 'keyword');
  for (const ex of cfg.semanticExemplars ?? []) add(ex, 'exemplar');

  return out;
}

/** 生成系统类目语义 Document 列表（不含用户学习规则） */
export function buildSystemCategorySemanticDocuments(): Document[] {
  const docs: Document[] = [];
  for (const [leafName, cfg] of Object.entries(LEAF_CATEGORY_MATCH)) {
    for (const meta of entriesForLeaf(leafName, cfg)) {
      docs.push(buildCategorySemanticDocument(meta));
    }
  }
  return docs;
}

export function buildSystemCategorySemanticMetas(): CategorySemanticMetadata[] {
  const metas: CategorySemanticMetadata[] = [];
  for (const [leafName, cfg] of Object.entries(LEAF_CATEGORY_MATCH)) {
    metas.push(...entriesForLeaf(leafName, cfg));
  }
  return metas;
}
