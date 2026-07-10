/**
 * Chroma VectorStore — LangChain 向量存储
 * 职责：管理三个 Collection，Chroma 不可用时优雅降级
 * RAG 链路：Embedding → 本模块 → Retriever
 */
import { Chroma } from '@langchain/community/vectorstores/chroma';
import type { EmbeddingsInterface } from '@langchain/core/embeddings';
import type { Document } from '@langchain/core/documents';
import { env } from '../../../config/env.js';
import { logger } from '../../../utils/logger.js';
import { createPlatformEmbeddings } from './embeddings.js';
import { splitDocuments } from './splitters.js';

/** 三个 RAG Collection 名称 */
export const RAG_COLLECTIONS = {
  USER_TRANSACTIONS: 'user_transactions',
  FINANCIAL_KNOWLEDGE: 'financial_knowledge',
  USER_REPORTS: 'user_reports',
  CATEGORY_SEMANTICS: 'category_semantics',
  INTENT_EXEMPLARS: 'intent_exemplars',
} as const;

/** 兼容旧代码的 Collection 别名 */
export const COLLECTIONS = {
  TRANSACTIONS: RAG_COLLECTIONS.USER_TRANSACTIONS,
  KNOWLEDGE: RAG_COLLECTIONS.FINANCIAL_KNOWLEDGE,
  REPORTS: RAG_COLLECTIONS.USER_REPORTS,
} as const;

export type RagCollectionName = (typeof RAG_COLLECTIONS)[keyof typeof RAG_COLLECTIONS];

let chromaAvailable: boolean | null = null;

/** 检测 Chroma 是否可用 */
export async function isChromaAvailable(): Promise<boolean> {
  if (chromaAvailable !== null) return chromaAvailable;
  const url = env.chromaUrl;
  try {
    const { ChromaClient } = await import('chromadb');
    const client = new ChromaClient({ path: url });
    await client.heartbeat();
    chromaAvailable = true;
  } catch (err) {
    logger.warn({ err, url }, 'Chroma 不可用，RAG 将跳过');
    chromaAvailable = false;
  }
  return chromaAvailable;
}

/** 获取指定 Collection 的 VectorStore（不可用时返回 null） */
export async function getVectorStore(
  collectionName: RagCollectionName | string,
  embeddings?: EmbeddingsInterface
): Promise<Chroma | null> {
  if (!(await isChromaAvailable())) return null;

  const emb = embeddings ?? createPlatformEmbeddings();
  if (!emb) {
    logger.warn('无 Embedding 能力，跳过 VectorStore 创建');
    return null;
  }

  const url = env.chromaUrl;
  try {
    return new Chroma(emb, { collectionName, url });
  } catch (err) {
    logger.error({ err, collectionName }, '创建 Chroma VectorStore 失败');
    return null;
  }
}

/** 向 Collection 写入文档 */
export async function addDocumentsToCollection(
  collectionName: RagCollectionName | string,
  documents: Document[],
  ids?: string[]
): Promise<boolean> {
  const store = await getVectorStore(collectionName);
  if (!store || documents.length === 0) return false;
  try {
    await store.addDocuments(documents, ids ? { ids } : undefined);
    return true;
  } catch (err) {
    logger.error({ err, collectionName }, '写入 Chroma 失败');
    return false;
  }
}

/** upsert 文档（自动切分，兼容 indexing.ts / indexKnowledge.ts） */
export async function upsertDocuments(
  collectionName: string,
  documents: Document[],
  ids?: string[]
): Promise<boolean> {
  const chunks = splitDocuments(documents);
  const chunkIds =
    ids ??
    chunks.map((chunk, i) => {
      const base = (chunk.metadata.transactionId as string) ||
        (chunk.metadata.source as string) ||
        `doc_${i}`;
      return `${base}_${i}`;
    });
  return addDocumentsToCollection(collectionName, chunks, chunkIds);
}

/** 从 Collection 删除指定 ID 文档 */
export async function deleteDocumentsFromCollection(
  collectionName: RagCollectionName | string,
  ids: string[]
): Promise<boolean> {
  const store = await getVectorStore(collectionName);
  if (!store || ids.length === 0) return false;
  try {
    await store.delete({ ids });
    return true;
  } catch (err) {
    logger.error({ err, collectionName }, '删除 Chroma 文档失败');
    return false;
  }
}

/** 兼容旧 API 的删除别名 */
export async function deleteDocuments(
  collectionName: string,
  ids: string[]
): Promise<boolean> {
  return deleteDocumentsFromCollection(collectionName, ids);
}

/** 重置 Chroma 可用性缓存（测试或重连用） */
export function resetChromaAvailabilityCache(): void {
  chromaAvailable = null;
}
