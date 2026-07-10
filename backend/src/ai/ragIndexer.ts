/**
 * RAG Indexer — 向量索引维护
 * 职责：交易 CRUD 增量索引、用户全量 reindex、知识库全量索引
 * 调用方：transactions route 钩子、POST /api/ai/reindex
 */
import prisma from '../config/db.js';
import { loadFinancialKnowledge } from './langchain/rag/loaders/knowledgeLoader.js';
import {
  loadTransactionById,
  loadUserTransactions,
} from './langchain/rag/loaders/transactionLoader.js';
import { splitDocuments } from './langchain/rag/splitters.js';
import {
  addDocumentsToCollection,
  deleteDocumentsFromCollection,
  isChromaAvailable,
  RAG_COLLECTIONS,
} from './langchain/rag/vectorStore.js';
import { logger } from '../utils/logger.js';

/** 交易 Document ID（与 Chroma 文档 ID 一致） */
export function transactionDocId(transactionId: string): string {
  return `tx_${transactionId}`;
}

/** 报告摘要 Document ID */
export function reportDocId(summaryId: string): string {
  return `report_${summaryId}`;
}

/** 按交易 ID 索引（供 transactions route 钩子，自动解析 userId） */
export async function indexTransactionById(transactionId: string): Promise<boolean> {
  const row = await prisma.transactions.findUnique({
    where: { id: transactionId },
    select: { user_id: true, deleted_at: true },
  });
  if (!row || row.deleted_at) {
    return removeTransactionIndex(transactionId);
  }
  return indexTransaction(row.user_id, transactionId);
}

/** 索引单条交易（创建/更新） */
export async function indexTransaction(
  userId: string,
  transactionId: string
): Promise<boolean> {
  if (!(await isChromaAvailable())) return false;

  const doc = await loadTransactionById(userId, transactionId);
  if (!doc) {
    await deleteDocumentsFromCollection(RAG_COLLECTIONS.USER_TRANSACTIONS, [
      transactionDocId(transactionId),
    ]);
    return false;
  }

  const chunks = splitDocuments([doc]);
  const ids = chunks.map((_, i) =>
    i === 0 ? transactionDocId(transactionId) : `${transactionDocId(transactionId)}_${i}`
  );

  // 先删旧文档再写入（更新场景）
  await deleteDocumentsFromCollection(RAG_COLLECTIONS.USER_TRANSACTIONS, [
    transactionDocId(transactionId),
  ]);

  return addDocumentsToCollection(RAG_COLLECTIONS.USER_TRANSACTIONS, chunks, ids);
}

/** 删除交易索引（软删除时调用） */
export async function removeTransactionIndex(transactionId: string): Promise<boolean> {
  if (!(await isChromaAvailable())) return false;
  return deleteDocumentsFromCollection(RAG_COLLECTIONS.USER_TRANSACTIONS, [
    transactionDocId(transactionId),
  ]);
}

/** 全量 reindex 用户交易 */
export async function reindexUserTransactions(userId: string): Promise<{ indexed: number }> {
  if (!(await isChromaAvailable())) {
    logger.warn({ userId }, 'Chroma 不可用，跳过 reindex');
    return { indexed: 0 };
  }

  const docs = await loadUserTransactions(userId);
  const chunks = splitDocuments(docs);
  if (chunks.length === 0) return { indexed: 0 };

  const ids = chunks.map((chunk, i) => {
    const txId = chunk.metadata.transactionId as string;
    return i === 0 || chunk.metadata.chunkIndex === 0
      ? transactionDocId(txId)
      : `${transactionDocId(txId)}_${chunk.metadata.chunkIndex}`;
  });

  const ok = await addDocumentsToCollection(RAG_COLLECTIONS.USER_TRANSACTIONS, chunks, ids);
  return { indexed: ok ? chunks.length : 0 };
}

/** 索引报告摘要到 user_reports Collection */
export async function indexReportSummary(
  userId: string,
  summaryId: string,
  summaryText: string,
  period: string
): Promise<boolean> {
  if (!(await isChromaAvailable())) return false;

  const doc = {
    pageContent: summaryText,
    metadata: { userId, type: 'report', period, summaryId },
  };
  const chunks = splitDocuments([doc]);
  const ids = chunks.map((_, i) =>
    i === 0 ? reportDocId(summaryId) : `${reportDocId(summaryId)}_${i}`
  );
  return addDocumentsToCollection(RAG_COLLECTIONS.USER_REPORTS, chunks, ids);
}

/** 全量索引财务知识库（部署时调用） */
export async function indexFinancialKnowledge(): Promise<{ indexed: number }> {
  if (!(await isChromaAvailable())) {
    logger.warn('Chroma 不可用，跳过知识库索引');
    return { indexed: 0 };
  }

  const docs = await loadFinancialKnowledge();
  const chunks = splitDocuments(docs);
  if (chunks.length === 0) return { indexed: 0 };

  const ids = chunks.map((chunk, i) => {
    const source = chunk.metadata.source as string;
    return `knowledge_${source}_${i}`;
  });

  const ok = await addDocumentsToCollection(RAG_COLLECTIONS.FINANCIAL_KNOWLEDGE, chunks, ids);
  return { indexed: ok ? chunks.length : 0 };
}
