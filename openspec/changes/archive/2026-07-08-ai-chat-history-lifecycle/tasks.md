## 1. 配置（backend/src/config）

- [x] 1.1 `env.ts` 新增 `AI_CHAT_MEMORY_WINDOW`（默认 20）与 `AI_CHAT_RETENTION_DAYS`（默认 90），含 Zod 校验
- [x] 1.2 `backend/.env.example` 补充上述变量说明

## 2. Memory 窗口（backend/src/ai）

- [x] 2.1 `prismaMessageHistory.ts` 新增 `getRecentMessages(limit)`，按 `created_at desc` 取最近 N 条后反转为升序
- [x] 2.2 `chatAgent.ts` 改用 `getRecentMessages(env.aiChatMemoryWindow)` 替代全量 `getMessages()`

## 3. 分页 API（backend/src/routes + schemas）

- [x] 3.1 复用或扩展 `schemas/common.ts` 分页 query schema（page、pageSize 上限 100）
- [x] 3.2 `GET /api/ai/chat/sessions/:id/messages` 返回 `{ total, page, pageSize, data }`，消息按 `created_at asc`
- [x] 3.3 `GET /api/ai/chat/sessions` 改为分页响应，移除硬编码 `take: 50`，按 `updated_at desc`

## 4. 保留策略与清理脚本（backend/src/scripts）

- [x] 4.1 新增 `cleanupAiChatSessions.ts`：按 `updated_at` 删除超保留期会话，输出删除计数，`retentionDays=0` 时跳过
- [x] 4.2 `package.json` 添加 `ai:cleanup-sessions` script
- [x] 4.3 README 或 deploy 文档注明 cron 调度示例

## 5. 前端适配（frontend/src）

- [x] 5.1 `api/index.ts` 更新 `sessions()` / `messages()` 支持分页参数与 `{ total, page, pageSize, data }` 响应类型
- [x] 5.2 `AiAssistantView.vue` 首屏加载最后一页（最新消息），向上滚动 prepend 上一页
- [x] 5.3 会话侧栏列表适配分页（首屏默认 pageSize，必要时加载更多）

## 6. 验证

- [x] 6.1 手动验证：50+ 条消息的会话 Agent 仅收到最近 20 条上下文
- [x] 6.2 手动验证：messages API 分页与前端向上加载
- [x] 6.3 运行清理脚本（测试库）确认过期会话被删除、活跃会话保留
- [x] 6.4 `backend` 与 `frontend` 执行 `npm run build` 通过
