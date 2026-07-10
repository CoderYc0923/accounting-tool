/**
 * 类目语义向量 — Chroma 写入/删除/计数
 */
import type { Document } from '@langchain/core/documents';
import {
  addDocumentsToCollection,
  deleteDocumentsFromCollection,
  getVectorStore,
  isChromaAvailable,
  RAG_COLLECTIONS,
} from '../langchain/rag/vectorStore.js';
import { createPlatformEmbeddings } from '../langchain/rag/embeddings.js';
import { logger } from '../../utils/logger.js';
import type { CategorySemanticMetadata, CategorySemanticSource } from './types.js';

export function categorySemanticDocId(meta: CategorySemanticMetadata): string {
  const userPart = meta.userId ?? 'system';
  const safePhrase = meta.phrase.replace(/\s+/g, '_').slice(0, 40);
  return `cat_sem_${userPart}_${meta.categoryName}_${safePhrase}`;
}

function docId(meta: CategorySemanticMetadata): string {
  return categorySemanticDocId(meta);
}

export function buildCategorySemanticDocument(meta: CategorySemanticMetadata): Document {
  return {
    pageContent: meta.phrase,
    metadata: {
      categoryName: meta.categoryName,
      categoryId: meta.categoryId ?? '',
      parentCategoryName: meta.parentCategoryName ?? '',
      phrase: meta.phrase,
      source: meta.source,
      userId: meta.userId ?? '',
      categoryType: meta.categoryType ?? '',
    },
  };
}

export async function upsertCategorySemantic(meta: CategorySemanticMetadata): Promise<boolean> {
  if (!(await isChromaAvailable()) || !createPlatformEmbeddings()) return false;
  const id = docId(meta);
  try {
    await deleteDocumentsFromCollection(RAG_COLLECTIONS.CATEGORY_SEMANTICS, [id]);
  } catch {
    /* 首次写入可能不存在 */
  }
  return addDocumentsToCollection(
    RAG_COLLECTIONS.CATEGORY_SEMANTICS,
    [buildCategorySemanticDocument(meta)],
    [id]
  );
}

export async function deleteCategorySemantic(
  userId: string | undefined,
  categoryName: string,
  phrase: string
): Promise<boolean> {
  const id = docId({
    categoryName,
    phrase,
    source: 'learning_rule' as CategorySemanticSource,
    userId,
  });
  return deleteDocumentsFromCollection(RAG_COLLECTIONS.CATEGORY_SEMANTICS, [id]);
}

export async function countCategorySemantics(): Promise<number> {
  if (!(await isChromaAvailable())) return 0;
  try {
    const { ChromaClient } = await import('chromadb');
    const { env } = await import('../../config/env.js');
    const client = new ChromaClient({ path: env.chromaUrl });
    const col = await client.getCollection({ name: RAG_COLLECTIONS.CATEGORY_SEMANTICS });
    return await col.count();
  } catch (err) {
    logger.warn({ err }, 'countCategorySemantics 失败');
    return 0;
  }
}
