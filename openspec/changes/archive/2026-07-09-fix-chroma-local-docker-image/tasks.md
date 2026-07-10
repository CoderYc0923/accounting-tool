## 1. Backend — CHROMA_URL 一致性修复

- [x] 1.1 `backend/src/ai/langchain/rag/vectorStore.ts`：`isChromaAvailable()` 与 `getVectorStore()` 改用 `env.chromaUrl`，移除裸 `process.env.CHROMA_URL` 早退
- [x] 1.2 `backend/src/scripts/checkChromaHealth.ts`：增强 notes（镜像未拉取 / 容器未启 / heartbeat 失败），输出实际使用的 `chromaUrl`
- [x] 1.3 验证：`npm run chroma:check` 在容器运行、未配置 `CHROMA_URL` 的 `.env` 下返回 `chromaHeartbeat: true`

## 2. 根目录脚本与 Compose

- [x] 2.1 `package.json`：新增 `chroma:pull`；`chroma:up` 改为 `docker compose up -d --pull missing chromadb`
- [x] 2.2 手动验证：`npm run chroma:pull` → `npm run chroma:up` → `docker images` 可见 `chromadb/chroma`

## 3. 文档

- [x] 3.1 `README.md`：Chroma 三步验证（pull → up → check）及「镜像首次不可见」说明
- [x] 3.2 `ARCHITECTURE.md` §7.3：国内拉取超时排障表
- [x] 3.3 `backend/.env.example`：保留 `CHROMA_URL` 注释说明「可选，默认 localhost:8000」

## 4. 验收

- [x] 4.1 `curl.exe http://localhost:8000/api/v1/heartbeat` 与 `npm run chroma:check` 结果一致
- [x] 4.2 `ragFullyOperational: true`（需 `ZHIPU_API_KEY` 已配置）
