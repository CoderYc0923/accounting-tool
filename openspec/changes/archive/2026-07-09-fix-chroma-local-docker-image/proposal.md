## Why

开发者本地 `docker images` 看不到 `chromadb/chroma` 镜像，且 `npm run chroma:check` 报告 `chromaHeartbeat: false`，容易误判为「Chroma 未接入」。实际情况是：镜像需首次 `docker compose pull/up` 后才会出现；容器已启动时 heartbeat 仍可能失败，因为 `isChromaAvailable()` 读取裸 `process.env.CHROMA_URL`（未在 `.env` 中配置时为 `undefined`），与 `env.ts` 默认值 `http://localhost:8000` 不一致。

## What Changes

- 新增 `npm run chroma:pull`：显式拉取 `chromadb/chroma:0.6.3`，并在 README 说明「镜像在首次 pull 前不会出现在 `docker images`」
- 修复 `isChromaAvailable()` / VectorStore：统一使用 `env.chromaUrl`（含默认值），避免未写 `CHROMA_URL` 时误报不可用
- 增强 `checkChromaHealth.ts`：区分「未配置 URL」「容器未启动」「heartbeat 超时」等场景，输出可操作的修复步骤
- README / ARCHITECTURE 补充：国内 Docker Hub 拉取失败时的排查（registry 镜像、手动 `docker pull`、验证命令）
- `chroma:up` 可选增加 `--pull missing`，确保 compose 在镜像缺失时自动拉取

## Capabilities

### New Capabilities

（无新增 capability）

### Modified Capabilities

- `local-dev-workflow`：补充 Chroma 镜像首次拉取、`chroma:pull` 脚本与国内网络故障排查要求
- `ai-rag-retrieval`：`isChromaAvailable()` 须与 `env.chromaUrl` 默认值一致；健康检查输出须区分配置缺失与服务不可达

## Impact

- **backend/**：`vectorStore.ts`、`checkChromaHealth.ts`
- **根目录**：`package.json`（`chroma:pull`）、`README.md`、`ARCHITECTURE.md`（Chroma 本地排障小节）
- **database/**：无变更
- **frontend/**：无变更
