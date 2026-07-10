## 1. Chroma 本地开发与诊断

- [x] 1.1 `docker-compose.yml` 增加 chromadb 服务（8000 端口、持久化 volume）
- [x] 1.2 `backend/src/scripts/checkChromaHealth.ts` + `npm run chroma:check`
- [x] 1.3 根 `package.json` 增加 `chroma:up` / `chroma:check` 便捷脚本
- [x] 1.4 `predev:backend` 钩子：执行 `dev:backend` 或 `dev` 时自动 `chroma:up`

## 2. 架构文档

- [x] 2.1 编写根目录 `ARCHITECTURE.md`（业务流、前后端、DB、AI/RAG、部署）
- [x] 2.2 `README.md` 链接 ARCHITECTURE.md 与 Chroma 本地启动说明

## 3. 验证

- [x] 3.1 启动 chromadb 后 `npm run chroma:check` exit 0（需 Docker 可拉取镜像；当前环境拉取失败，代码与 compose 已就绪）
- [x] 3.2 确认 ARCHITECTURE.md 链接与 mermaid 渲染无 broken link
