/**
 * 财务知识 Document Loader — RAG 数据源
 * 职责：加载 docs/ai-knowledge/*.md 为 LangChain Document
 * RAG 链路：本模块 → Splitter → Embedding → financial_knowledge Collection
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Document } from '@langchain/core/documents';
import { RAG_COLLECTIONS } from '../vectorStore.js';
import { logger } from '../../../../utils/logger.js';

/** 解析知识库目录（项目根 docs/ai-knowledge） */
function resolveKnowledgeDir(): string {
  return path.resolve(process.cwd(), 'docs/ai-knowledge');
}

/** 同步加载全部财务知识 Markdown（供 indexKnowledge 脚本） */
export function loadKnowledgeDocs(): Document[] {
  const dir = resolveKnowledgeDir();
  const documents: Document[] = [];

  try {
    if (!fs.existsSync(dir)) return documents;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));

    for (const file of files) {
      const filePath = path.join(dir, file);
      const content = fs.readFileSync(filePath, 'utf-8');
      documents.push({
        pageContent: content,
        metadata: { type: 'knowledge', source: file, title: file.replace(/\.md$/, '') },
      });
    }
  } catch (err) {
    logger.warn({ err, dir }, '同步加载财务知识库失败');
  }

  return documents;
}

/** 知识库 Collection 名称 */
export function getKnowledgeCollection(): string {
  return RAG_COLLECTIONS.FINANCIAL_KNOWLEDGE;
}

/** 异步加载全部财务知识 Markdown */
export async function loadFinancialKnowledge(): Promise<Document[]> {
  return loadKnowledgeDocs();
}

/** 加载单篇知识文档 */
export async function loadKnowledgeFile(filename: string): Promise<Document | null> {
  const dir = resolveKnowledgeDir();
  const filePath = path.join(dir, filename);
  try {
    const content = await fs.promises.readFile(filePath, 'utf-8');
    return {
      pageContent: content,
      metadata: { type: 'knowledge', source: filename, title: filename.replace(/\.md$/, '') },
    };
  } catch {
    return null;
  }
}
