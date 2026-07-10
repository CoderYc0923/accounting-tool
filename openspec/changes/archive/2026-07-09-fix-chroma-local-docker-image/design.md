## Context

- `docker-compose.yml` 已定义 `chromadb` 服务（`chromadb/chroma:0.6.3`，端口 8000）
- 根 `package.json` 有 `chroma:up`、`chroma:check`，`predev:backend` 自动 `chroma:up`
- 开发者常见困惑：`docker images` 无 chroma 镜像 → 实际需首次 `pull`/`up` 后才有
- 另一隐蔽问题：`backend/src/config/env.ts` 对 `CHROMA_URL` 默认 `http://localhost:8000`，但 `vectorStore.ts` 的 `isChromaAvailable()` 读 `process.env.CHROMA_URL` 且无 fallback；若 `backend/.env` 未显式写入该变量（当前常见），函数在 heartbeat 前就返回 `false`
- 容器已运行且 `curl http://localhost:8000/api/v1/heartbeat` 成功时，`npm run chroma:check` 仍可能误报

## Goals / Non-Goals

**Goals:**

- 本地开发者能按文档一步验证：镜像存在 → 容器运行 → heartbeat 成功 → `ragFullyOperational`
- 修复 `CHROMA_URL` 默认值不一致导致的假阴性
- 提供 `chroma:pull` 与国内网络拉取排障说明

**Non-Goals:**

- 不更换向量库或 Embedding 提供商
- 不修改生产 `docker-compose.prod.yml` 拓扑
- 不在 Chroma 拉取失败时阻断 backend 启动（保持现有降级策略）

## Decisions

### 1. 统一 Chroma URL 来源

**决定**：`vectorStore.ts` 改为 `import { env } from '../../../config/env.js'`，`isChromaAvailable()` 与 `getVectorStore()` 均使用 `env.chromaUrl`。

**理由**：`env.ts` 已通过 zod 提供默认值，避免 dotenv 未加载变量时的分叉逻辑。

**备选**：在 `vectorStore` 内写 `process.env.CHROMA_URL ?? 'http://localhost:8000'` — 拒绝，会与 `env.ts` 双重维护。

### 2. 显式 `chroma:pull` 脚本

**决定**：根 `package.json` 增加：

```json
"chroma:pull": "docker compose pull chromadb"
```

并将 `chroma:up` 改为 `docker compose up -d --pull missing chromadb`，镜像缺失时 compose 自动拉取。

**理由**：用户先跑 `chroma:pull` 可单独观察拉取进度；`--pull missing` 减少「有 compose 无镜像」的遗漏。

### 3. 健康检查分级提示

**决定**：`checkChromaHealth.ts` 输出增加 `dockerImageHint`、`containerRunningHint`（通过可选 shell 检测或纯 HTTP 超时区分），notes 数组按场景给出：

- 无镜像 → 运行 `npm run chroma:pull`
- 有镜像无容器 → `npm run chroma:up`
- 容器在但 heartbeat 失败 → 查端口占用 / 防火墙
- URL 配置与默认不一致 → 提示检查 `backend/.env`

实现上保持脚本跨平台：优先 HTTP 探测 + 明确 `env.chromaUrl` 展示，Docker CLI 检测为可选增强（Windows PowerShell 兼容）。

### 4. 文档更新位置

**决定**：README「混合开发」小节增加 Chroma 三步验证；`ARCHITECTURE.md` §7.3 增加「镜像不可见 / 拉取超时」排障表。

## Risks / Trade-offs

- **[Risk] 国内 Docker Hub 拉取超时** → 文档说明切换 registry 或手动 `docker pull chromadb/chroma:0.6.3`；不内置镜像代理配置以免环境耦合
- **[Risk] `predev:backend` 拉取阻塞 dev 启动** → 保持 `chroma:up -d` 非阻塞；拉取失败时 compose 报错可见，backend 仍可手动跳过 predev 启动
- **[Trade-off] env 模块在 vectorStore 引入循环依赖** → `env.ts` 不依赖 ai 模块，安全

## Migration Plan

1. 合并代码后开发者执行 `npm run chroma:pull && npm run chroma:up`
2. 无需数据库迁移
3. 已有 `backend/.env` 可不补 `CHROMA_URL`（修复后默认生效）；建议从 `.env.example` 同步一行以便显式可见

## Open Questions

（无）
