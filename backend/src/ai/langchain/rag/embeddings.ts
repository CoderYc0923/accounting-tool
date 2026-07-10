/**
 * 智谱 Embedding — LangChain Embeddings 适配
 * 职责：调用 embedding-2 将文本转为向量
 * RAG 链路：Loader → Splitter → 本模块 → Chroma VectorStore
 */
import { Embeddings, type EmbeddingsParams } from '@langchain/core/embeddings';
import { logger } from '../../../utils/logger.js';

const ZHIPU_EMBEDDING_URL = 'https://open.bigmodel.cn/api/paas/v4/embeddings';
const MODEL = 'embedding-2';

export class ZhipuEmbeddings extends Embeddings {
  private apiKey: string;

  constructor(params?: EmbeddingsParams & { apiKey?: string }) {
    super(params ?? {});
    this.apiKey = params?.apiKey ?? process.env.ZHIPU_API_KEY ?? '';
  }

  /** 批量嵌入文档 */
  async embedDocuments(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('ZHIPU_API_KEY 未配置，无法生成 Embedding');
    }
    const results: number[][] = [];
    // 智谱 API 单次有长度限制，分批处理
    const batchSize = 16;
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const vectors = await this.callEmbeddingApi(batch);
      results.push(...vectors);
    }
    return results;
  }

  /** 嵌入单条查询 */
  async embedQuery(text: string): Promise<number[]> {
    const [vector] = await this.embedDocuments([text]);
    return vector;
  }

  private async callEmbeddingApi(inputs: string[]): Promise<number[][]> {
    try {
      const res = await fetch(ZHIPU_EMBEDDING_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model: MODEL, input: inputs }),
      });
      if (!res.ok) {
        throw new Error(`Embedding API 返回 ${res.status}`);
      }
      const data = (await res.json()) as {
        data?: { embedding: number[] }[];
      };
      return (data.data ?? []).map((d) => d.embedding);
    } catch (err) {
      logger.error({ err }, '智谱 Embedding 调用失败');
      throw err;
    }
  }
}

/** 创建平台 Embedding 实例（无 Key 时返回 null） */
export function createPlatformEmbeddings(): ZhipuEmbeddings | null {
  if (!process.env.ZHIPU_API_KEY) return null;
  return new ZhipuEmbeddings();
}
