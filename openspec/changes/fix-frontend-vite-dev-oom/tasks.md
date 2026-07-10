## 1. 清理重复 Vite 配置产物

- [ ] 1.1 从 git 删除 `frontend/vite.config.js`、`frontend/vite.config.d.ts`（保留 `vite.config.ts`）
- [ ] 1.2 更新 `frontend/.gitignore`（或根 `.gitignore`）：忽略上述产物及 `tsconfig.tsbuildinfo`

## 2. 调整 dev 启动脚本

- [ ] 2.1 修改 `frontend/package.json`：`dev` 使用 `--max-old-space-size=2048` 且 `--config vite.config.ts`
- [ ] 2.2 确认根目录 `npm run dev:frontend` 透传生效

## 3. 文档

- [ ] 3.1 README「快速开始」或故障排查：Windows Vite/esbuild OOM 说明与步骤

## 4. 验证

- [ ] 4.1 本地执行 `npm run dev:frontend` → Vite 成功启动，无 esbuild OOM
- [ ] 4.2 访问 `http://localhost:5173` 页面可加载
- [ ] 4.3 `npm run build --prefix frontend` 仍成功
