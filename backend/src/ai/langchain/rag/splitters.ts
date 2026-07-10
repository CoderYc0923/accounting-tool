/**
 * 文本切分 — RAG Document Splitter
 * 职责：将长文本切为 500 字符块、50 字符重叠
 * RAG 链路：Loader → 本模块 → Embedding → Chroma
 */
import type { Document } from '@langchain/core/documents';

export interface SplitOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

const DEFAULT_CHUNK_SIZE = 500;
const DEFAULT_CHUNK_OVERLAP = 50;

/** 递归字符切分（简化实现，不依赖 @langchain/textsplitters） */
export function splitDocuments(
  documents: Document[],
  options?: SplitOptions
): Document[] {
  const chunkSize = options?.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const chunkOverlap = options?.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;
  const result: Document[] = [];

  for (const doc of documents) {
    const chunks = splitText(doc.pageContent, chunkSize, chunkOverlap);
    chunks.forEach((chunk, index) => {
      result.push({
        pageContent: chunk,
        metadata: { ...doc.metadata, chunkIndex: index },
      });
    });
  }
  return result;
}

/** 按字符长度切分文本 */
export function splitText(
  text: string,
  chunkSize = DEFAULT_CHUNK_SIZE,
  chunkOverlap = DEFAULT_CHUNK_OVERLAP
): string[] {
  if (text.length <= chunkSize) return [text];

  const separators = ['\n\n', '\n', '。', '！', '？', '；', ' '];
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);
    if (end < text.length) {
      let splitAt = -1;
      for (const sep of separators) {
        const idx = text.lastIndexOf(sep, end);
        if (idx > start + chunkSize / 2) {
          splitAt = idx + sep.length;
          break;
        }
      }
      if (splitAt > start) end = splitAt;
    }
    chunks.push(text.slice(start, end).trim());
    start = Math.max(end - chunkOverlap, start + 1);
  }

  return chunks.filter(Boolean);
}
