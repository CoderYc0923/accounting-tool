/**
 * 本地 Chroma / RAG 连通性诊断脚本
 * 用法：cd backend && npx tsx src/scripts/checkChromaHealth.ts
 */
import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import { isChromaAvailable, resetChromaAvailabilityCache } from '../ai/langchain/rag/vectorStore.js';
import { createPlatformEmbeddings } from '../ai/langchain/rag/embeddings.js';
import { countCategorySemantics } from '../ai/semantic/categorySemanticStore.js';
import { env } from '../config/env.js';

dotenv.config();

type ContainerState = 'running' | 'stopped' | 'missing' | 'unknown';

function getChromaContainerState(): ContainerState {
  try {
    const out = execSync(
      'docker ps -a --filter name=accounting-tool-chromadb --format "{{.State}}"',
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    ).trim();
    if (!out) return 'missing';
    if (out.toLowerCase().includes('running')) return 'running';
    return 'stopped';
  } catch {
    return 'unknown';
  }
}

function hasChromaImage(): boolean | null {
  try {
    const out = execSync('docker images chromadb/chroma --format "{{.Repository}}"', {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
    return out.includes('chromadb/chroma');
  } catch {
    return null;
  }
}

async function probeHttpHeartbeat(url: string): Promise<boolean> {
  try {
    const base = url.replace(/\/$/, '');
    const res = await fetch(`${base}/api/v1/heartbeat`, {
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function buildChromaNotes(
  chromaAvailable: boolean,
  containerState: ContainerState,
  imagePresent: boolean | null
): string[] {
  const notes: string[] = [];

  if (chromaAvailable) return notes;

  if (imagePresent === false) {
    notes.push('本地无 chromadb/chroma 镜像：首次使用请执行 npm run chroma:pull（pull 成功前 docker images 不会显示该镜像）');
  }

  if (containerState === 'missing') {
    notes.push('未找到 accounting-tool-chromadb 容器：执行 npm run chroma:up 启动');
  } else if (containerState === 'stopped') {
    notes.push('chromadb 容器已存在但未运行：执行 npm run chroma:up 或 docker start accounting-tool-chromadb');
  } else if (containerState === 'running') {
    notes.push('容器在运行但 heartbeat 失败：检查 CHROMA_URL 端口、防火墙或 docker logs accounting-tool-chromadb');
  } else if (imagePresent !== false && containerState === 'unknown') {
    notes.push('无法检测 Docker 状态：请确认 Docker Desktop 已启动，并手动执行 npm run chroma:pull && npm run chroma:up');
  }

  if (notes.length === 0) {
    notes.push('Chroma 未连通：执行 npm run chroma:pull → chroma:up → chroma:check，或设置 CHROMA_URL 指向可达实例');
  }

  return notes;
}

async function main() {
  resetChromaAvailabilityCache();
  const chromaUrl = env.chromaUrl;
  const chromaEnvExplicit = Boolean(process.env.CHROMA_URL);
  const containerState = getChromaContainerState();
  const imagePresent = hasChromaImage();
  const httpHeartbeat = await probeHttpHeartbeat(chromaUrl);
  const chromaAvailable = await isChromaAvailable();
  const embeddings = createPlatformEmbeddings();
  const categorySemanticsCount = chromaAvailable ? await countCategorySemantics() : 0;
  const categorySemanticsReady = categorySemanticsCount > 0;

  const report = {
    chromaUrl,
    chromaEnvExplicit,
    chromaHeartbeat: chromaAvailable,
    httpHeartbeatProbe: httpHeartbeat,
    dockerImagePresent: imagePresent,
    dockerContainerState: containerState,
    zhipuApiKeyConfigured: Boolean(env.zhipuApiKey),
    embeddingReady: Boolean(embeddings),
    categorySemanticsCount,
    categorySemanticsReady,
    ragFullyOperational: chromaAvailable && Boolean(embeddings),
    ragAvailableInChat: chromaAvailable,
    notes: [] as string[],
  };

  report.notes.push(...buildChromaNotes(chromaAvailable, containerState, imagePresent));

  if (!chromaEnvExplicit) {
    report.notes.push('backend/.env 未显式配置 CHROMA_URL，已使用默认值 http://localhost:8000');
  }

  if (!embeddings) {
    report.notes.push('ZHIPU_API_KEY 未配置：无法生成 Embedding，RAG 写入/检索会跳过');
  }
  if (chromaAvailable && embeddings) {
    report.notes.push('RAG 链路就绪：chatAgent 将挂载 search_transaction_memory 等 Tools');
  }
  if (chromaAvailable && embeddings && !categorySemanticsReady) {
    report.notes.push('category_semantics 未索引：执行 npm run semantic:index');
  }

  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ragFullyOperational ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
