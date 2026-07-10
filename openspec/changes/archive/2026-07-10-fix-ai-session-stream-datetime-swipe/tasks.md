## 1. 后端会话标题（backend）

- [x] 1.1 在 `prismaMessageHistory.ts` 首条 user 消息写入时，将 session `title` 更新为消息前 5 字（仅当当前 title 为「新对话」）

## 2. AI 会话生命周期（frontend）

- [x] 2.1 `AiAssistantView`：新增 `initNewSession()`，在 `onMounted`（及 `onActivated` 若需要）调用，进入 `/ai` 即分配新 sessionId
- [x] 2.2 `send()` 复用 `activeSessionId`，移除 send 内新建 UUID 逻辑；`selectSession` / 「新对话」行为与 spec 一致
- [x] 2.3 验收：同页连续 3 条消息仅 1 个会话；切换 Tab 再进 AI 产生新会话

## 3. 流式打字机（frontend + vite）

- [x] 3.1 `vite.config.ts`：为 `/api/ai/chat` SSE 响应禁用代理缓冲
- [x] 3.2 新增 `useTypewriter` 或等价逻辑：token 入队、逐字渲染；`onDone` 不整段覆盖
- [x] 3.3 验收：发送消息后可见逐步打字效果

## 4. 全局时间格式（frontend）

- [x] 4.1 新增 `utils/formatDateTime.ts`
- [x] 4.2 替换 `AiAssistantView`、账单等页面中的时间展示为 `YYYY/MM/DD HH:mm:ss`
- [x] 4.3 grep 确认无遗漏的 `toLocaleString` 用于用户可见时间

## 5. 右滑删除修复（frontend）

- [x] 5.1 回滚 `index.css` 对 `.van-swipe-cell__wrapper` 的 overflow 规则
- [x] 5.2 为各 `van-swipe-cell` 设置 `right-width`，danger 按钮样式确保可见
- [x] 5.3 更新 `STYLES.md`；验收未滑动无红线、滑动后删除按钮红色可见

## 6. 整体验收

- [x] 6.1 `npm run build`（frontend）通过
- [x] 6.2 `npm test`（backend）通过（若有相关测试则补充）
