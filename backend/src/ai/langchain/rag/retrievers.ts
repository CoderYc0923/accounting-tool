/**
 * RAG Retriever 与 Retriever Tool — LangChain 检索
 * 职责：按 userId 过滤检索，封装为 Agent 可调 Tool
 * Agent 链路：chatAgent → RAG Tools → 本模块 → Chroma
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import type { Document } from '@langchain/core/documents';
import type { VectorStoreRetriever } from '@langchain/core/vectorstores';
import {
  getVectorStore,
  isChromaAvailable,
  RAG_COLLECTIONS,
  type RagCollectionName,
} from './vectorStore.js';

const searchSchema = z.object({
  query: z.string().describe('语义检索查询'),
  limit: z.number().int().min(1).max(10).optional().default(5),
});

/** 创建带 userId 过滤的 Retriever */
export async function createUserScopedRetriever(
  userId: string,
  collectionName: RagCollectionName,
  k = 5
): Promise<VectorStoreRetriever | null> {
  const store = await getVectorStore(collectionName);
  if (!store) return null;

  return store.asRetriever({
    k,
    filter: { userId },
  });
}

/** 创建财务知识库 Retriever（无 userId 过滤） */
export async function createKnowledgeRetriever(k = 5): Promise<VectorStoreRetriever | null> {
  const store = await getVectorStore(RAG_COLLECTIONS.FINANCIAL_KNOWLEDGE);
  if (!store) return null;
  return store.asRetriever({ k });
}

/** 将 Retriever 封装为 DynamicStructuredTool */
function retrieverToTool(
  name: string,
  description: string,
  retriever: VectorStoreRetriever
) {
  return new DynamicStructuredTool({
    name,
    description,
    schema: searchSchema,
    func: async ({ query, limit }) => {
      const docs = await retriever.invoke(query);
      const sliced = (docs as Document[]).slice(0, limit ?? 5);
      return JSON.stringify(
        sliced.map((d) => ({
          content: d.pageContent,
          metadata: d.metadata,
        }))
      );
    },
  });
}

/** 为用户创建全部 RAG Tools（Chroma 不可用时返回空数组） */
export async function createRagToolsForUser(userId: string) {
  if (!(await isChromaAvailable())) return [];

  const tools = [];

  const txRetriever = await createUserScopedRetriever(
    userId,
    RAG_COLLECTIONS.USER_TRANSACTIONS
  );
  if (txRetriever) {
    tools.push(
      retrieverToTool(
        'search_transaction_memory',
        '语义检索用户历史消费记录（模糊描述、类似消费）。检索到的金额须用 SQL 工具二次验证。',
        txRetriever
      )
    );
  }

  const reportRetriever = await createUserScopedRetriever(
    userId,
    RAG_COLLECTIONS.USER_REPORTS
  );
  if (reportRetriever) {
    tools.push(
      retrieverToTool(
        'search_report_history',
        '检索用户历史 AI 消费报告摘要，用于跨会话引用。',
        reportRetriever
      )
    );
  }

  const knowledgeRetriever = await createKnowledgeRetriever();
  if (knowledgeRetriever) {
    tools.push(
      retrieverToTool(
        'search_financial_knowledge',
        '检索通用理财/预算知识库，回答理财观念类问题。',
        knowledgeRetriever
      )
    );
  }

  return tools;
}
