## Context

**会话问题根因分析：**

- `AiAssistantView` 在 `onMounted` 仅 `loadSessions()`，未初始化 `activeSessionId`；首次 `send()` 才生成 UUID
- 每次 `send()` 完成后 `loadSessions()` 刷新列表；若后端每次创建新 session（或 title 均为「新对话」），用户感知为「一问一会话」
- 后端 `ensureSession` 在收到客户端 UUID 时应 upsert 同 id；需排查是否 `onSession`/`onDone` 覆盖了 `activeSessionId` 为不同值
- 用户期望：**进入 `/ai` = 新会话**；**同页多轮 = 同 session**；标题 = 首条消息前 5 字

**流式问题根因：**

- 后端 `orchestrateChatStream` 先完整 `orchestrateChat` 再 20 字符分块 yield，所有 token 可能在单次 TCP 读取中到达
- Vite dev proxy 默认可能缓冲 `text/event-stream` 响应
- 前端 `onDone` 用 `payload.content` 整段赋值，即使 token 已追加也会在最后一帧「跳变」
- 需在代理层禁用缓冲 + 前端 typewriter 队列（rAF 逐字消费 buffer）

**Swipe 问题根因：**

- `polish-mobile-ui-scroll-layout` 对 `.van-swipe-cell__wrapper { overflow: hidden }` 导致右滑区域被裁切，删除按钮显示为白色/不可见
- 未滑动红线需用其他方式（`right-width`、仅外层 group overflow、Vant 默认 clip）

## Goals / Non-Goals

**Goals:**

- 正确的会话生命周期与标题规则
- 可感知的打字机流式输出
- 全局 `YYYY/MM/DD HH:mm:ss` 时间格式
- 右滑删除：无红线 + 滑动后按钮可见

**Non-Goals:**

- 真 LLM token 级流式（后端仍可先算完再分块）
- AiQuickAsk 嵌入式组件会话逻辑变更
- 数据库 schema 变更

## Decisions

### 1. 会话：路由进入时 `initNewSession()`

**方案：**

- `onMounted` + `onActivated`（若 router 使用 keep-alive）调用 `initNewSession()`：生成 UUID、清空 messages、重置分页状态
- `send()` 仅使用现有 `activeSessionId`，不再在 send 内新建
- `selectSession(id)` 加载历史并绑定该 id
- 「新对话」按钮调用 `initNewSession()`
- 离开 Tab 再进入 → 新会话（符合用户「每次进入路由开新会话」）

**文件：** `frontend/src/views/AiAssistantView.vue`

### 2. 标题：后端首条 user 消息时更新

**方案：** 在 `PrismaChatMessageHistory.addMessages` 或 `ensureSession` 后首次 persist 时：

```typescript
if (role === 'user') {
  const count = await prisma.ai_chat_messages.count({ where: { session_id, role: 'user' } });
  if (count === 0) {
    const title = message.slice(0, 5) || '新对话';
    await prisma.ai_chat_sessions.update({ where: { id }, data: { title } });
  }
}
```

注意：addMessages 在 insert 前 count===0，title = first 5 chars of current message.

**文件：** `backend/src/ai/langchain/memory/prismaMessageHistory.ts`

### 3. 流式：代理 + 前端 typewriter

**Vite proxy** (`vite.config.ts`):

```typescript
proxy: {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyRes', (proxyRes, req) => {
        if (req.url?.includes('/ai/chat') && proxyRes.headers['content-type']?.includes('text/event-stream')) {
          proxyRes.headers['cache-control'] = 'no-cache';
          proxyRes.headers['x-accel-buffering'] = 'no';
        }
      });
    },
  },
},
```

**前端 typewriter composable** `useTypewriter.ts`:

- `onToken` 将 chunk 推入队列
- `requestAnimationFrame` 或 `setInterval(16ms)` 每次从队列取 1–2 字符 append 到 message
- `onDone`：仅 flush 剩余队列，不直接 `msg.content = payload.content`（除非校验差异）

**文件：** `frontend/src/composables/useTypewriter.ts`、`frontend/src/views/AiAssistantView.vue`、`frontend/vite.config.ts`

### 4. 时间格式工具

```typescript
// formatDateTime.ts
export function formatDateTime(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth()+1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
```

替换：`AiAssistantView`、`TransactionsView`（若展示时间）、其他 grep 到的展示点。

### 5. Swipe：回滚 wrapper overflow，改用 right-width

- 删除 `index.css` 中 `.van-swipe-cell__wrapper { overflow: hidden }`
- 保留或仅 `.van-swipe-cell { overflow: hidden }` on list container level
- 各 `van-swipe-cell` 设置 `:right-width="64"` 或 `65`（与按钮宽度一致）
- danger 按钮加 `class="delete-swipe-btn"` + CSS 确保 `background: var(--van-danger-color); color: #fff`
- `van-cell-group` 保留 `overflow-hidden` 用于 inset 圆角

**文件：** `index.css`、`TransactionsView.vue`、`CategoriesView.vue`、`AiAssistantView.vue`、`STYLES.md`

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| keep-alive 导致 onMounted 不重复触发 | 使用 `onActivated` 检测从其他 Tab 返回 |
| typewriter 延迟总时长 | done 后快速 flush 队列 |
| 首条消息 title 含 emoji/空格 | slice(0,5) 按 JS 字符，与需求一致 |
| 生产 nginx 仍缓冲 SSE | 文档注明 prod 需 `proxy_buffering off` |

## Migration Plan

1. 后端 title 逻辑 → 重启 backend
2. 前端会话 + 流式 + swipe + datetime
3. `npm run build` 前后端
4. 手动验收：同会话 3 轮、打字机、时间格式、swipe

## Open Questions

- Tab 切换是否 keep-alive？检查 `MainLayout` / router — 若无 keep-alive，`onMounted` 每次进入即可。
