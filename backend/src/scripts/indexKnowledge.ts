/**
 * 财务知识库全量索引脚本
 * 用法: npx tsx src/scripts/indexKnowledge.ts
 */
import { loadKnowledgeDocs, getKnowledgeCollection } from '../ai/langchain/rag/loaders/knowledgeLoader.js';
import { upsertDocuments } from '../ai/langchain/rag/vectorStore.js';
import { logger } from '../utils/logger.js';

async function main() {
  const docs = loadKnowledgeDocs();
  if (docs.length === 0) {
    logger.warn('未找到知识库文档，请检查 docs/ai-knowledge/');
    process.exit(0);
  }
  const ok = await upsertDocuments(getKnowledgeCollection(), docs);
  logger.info({ count: docs.length, ok }, '知识库索引完成');
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  logger.error({ err }, '知识库索引失败');
  process.exit(1);
});
