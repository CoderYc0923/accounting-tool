/**
 * 全量索引 category_semantics 与 intent_exemplars
 * 用法：cd backend && npm run semantic:index
 */
import dotenv from 'dotenv';
import {
  buildSystemCategorySemanticMetas,
} from '../ai/semantic/categoryIndex.js';
import { buildIntentExemplarDocuments } from '../ai/semantic/intentIndex.js';
import {
  buildCategorySemanticDocument,
  categorySemanticDocId,
} from '../ai/semantic/categorySemanticStore.js';
import {
  addDocumentsToCollection,
  deleteDocumentsFromCollection,
  isChromaAvailable,
  RAG_COLLECTIONS,
  resetChromaAvailabilityCache,
} from '../ai/langchain/rag/vectorStore.js';
import { createPlatformEmbeddings } from '../ai/langchain/rag/embeddings.js';

dotenv.config();

async function main() {
  resetChromaAvailabilityCache();
  if (!(await isChromaAvailable())) {
    console.error(JSON.stringify({ ok: false, error: 'Chroma 不可用' }));
    process.exit(1);
  }
  if (!createPlatformEmbeddings()) {
    console.error(JSON.stringify({ ok: false, error: 'ZHIPU_API_KEY 未配置' }));
    process.exit(1);
  }

  const categoryMetas = buildSystemCategorySemanticMetas();
  const categoryDocs = categoryMetas.map(buildCategorySemanticDocument);
  const categoryIds = categoryMetas.map(categorySemanticDocId);

  const intentDocs = buildIntentExemplarDocuments();
  const intentIds = intentDocs.map((d) => String((d.metadata as { docId: string }).docId));

  for (const id of categoryIds) {
    await deleteDocumentsFromCollection(RAG_COLLECTIONS.CATEGORY_SEMANTICS, [id]).catch(() => {});
  }
  const catOk = await addDocumentsToCollection(
    RAG_COLLECTIONS.CATEGORY_SEMANTICS,
    categoryDocs,
    categoryIds
  );
  if (!catOk) {
    console.error(JSON.stringify({ ok: false, error: 'category_semantics 写入失败' }));
    process.exit(1);
  }

  for (const id of intentIds) {
    await deleteDocumentsFromCollection(RAG_COLLECTIONS.INTENT_EXEMPLARS, [id]).catch(() => {});
  }
  const intentOk = await addDocumentsToCollection(
    RAG_COLLECTIONS.INTENT_EXEMPLARS,
    intentDocs,
    intentIds
  );
  if (!intentOk) {
    console.error(JSON.stringify({ ok: false, error: 'intent_exemplars 写入失败' }));
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        categorySemanticsCount: categoryDocs.length,
        intentExemplarsCount: intentDocs.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
