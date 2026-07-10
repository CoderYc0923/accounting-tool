## MODIFIED Requirements

### Requirement: 应用在宿主机热重载运行

系统 SHALL 在混合模式下于宿主机运行 backend 与 frontend 开发服务器，不依赖 compose 中的 backend/frontend 服务。

前端 Vite 配置 SHALL 仅以 `frontend/vite.config.ts` 为源文件；MUST NOT 在仓库中保留与之重复的 `vite.config.js` 编译产物作为生效配置。

#### Scenario: 启动后端开发服务

- **WHEN** 开发者在 `backend/` 配置好 `.env` 后执行 `npm run dev`
- **THEN** API 监听 `http://localhost:3000`
- **AND** 使用 `tsx watch` 实现源码变更自动重启

#### Scenario: 启动前端开发服务

- **WHEN** 开发者在 `frontend/` 或根目录执行 `npm run dev:frontend`
- **THEN** 前端 SHALL 成功启动并监听 `http://localhost:5173`
- **AND** `/api` 请求代理到 `http://localhost:3000`
- **AND** MUST NOT 因 esbuild 加载配置时 OOM 而失败（在 8GB 内存 Windows 宿主机、无其他大量 Node 进程占用的典型条件下）

#### Scenario: Windows 前端 dev OOM 排查

- **WHEN** 开发者遇到 `fatal error: out of memory allocating heap arena map` 或 esbuild `The service was stopped`
- **THEN** README 或本地开发文档 SHALL 提供排查步骤：关闭多余 Node 进程、确认使用 `vite.config.ts`、重装 `frontend/node_modules`、按需调整 Node 堆上限
