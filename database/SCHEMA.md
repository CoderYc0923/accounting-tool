# 数据库表结构说明

AI 智能记账使用 **MySQL 8.x**，库名 `accounting_tool`，字符集 `utf8mb4_unicode_ci`。

## 结构定义来源

| 文件 | 用途 |
|------|------|
| [`schema.sql`](./schema.sql) | Docker 首次初始化 DDL（挂载为 `init/01-schema.sql`） |
| [`../backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) | 应用运行时 ORM（Prisma + MariaDB adapter） |

**维护约定：** 修改表结构时须**同时**更新以下三处并保持语义一致：

1. `database/schema.sql` — Docker 首次建库 DDL（source of truth）
2. `backend/prisma/schema.prisma` — ORM model 字段、`@@index`、`@@unique`、enum
3. 本文档 `SCHEMA.md` — 中文说明与索引章节

**已有库升级：** 非空数据库须额外提供 `database/migrations/` 下可执行 SQL（如 `001-add-transactions-composite-index.sql`），不强制使用 Prisma Migrate。

**推荐顺序：** 先改 `schema.sql` → 同步 `schema.prisma` → 更新 `SCHEMA.md` → 编写 migration（若需）。

后端访问方式：

- 常规 CRUD：`prisma.<model>.*`（见 `backend/src/config/db.ts`）
- 复杂统计：`query()` 原始 SQL（如 `backend/src/routes/reports.ts`）

---

## 实体关系图

```mermaid
erDiagram
  users ||--o{ transactions : records
  users ||--o{ categories : owns_custom
  users ||--o{ budgets : sets
  users ||--o{ ai_learning_rules : learns
  users ||--o{ backups : exports
  users ||--o{ user_llm_credentials : byok_keys
  users ||--o{ ai_chat_sessions : chats
  users ||--o{ ai_report_summaries : reports

  ai_chat_sessions ||--o{ ai_chat_messages : contains
  users ||--o{ family_members : joins
  users ||--o{ families : administers

  families ||--o{ family_members : has
  families ||--o{ transactions : shared_bills
  families ||--o{ budgets : family_budget

  categories ||--o{ categories : parent_child
  categories ||--o{ transactions : classifies
  categories ||--o{ budgets : category_cap
  categories ||--o{ ai_learning_rules : maps_keyword
```

---

## 表职责速查

| 表 | 中文名 | 核心职责 |
|----|--------|----------|
| `users` | 用户 | 账号、资料、默认月预算、主题/隐私锁/AI 偏好 |
| `categories` | 类目 | 支出/收入分类，二级树，系统预设 + 用户自定义 |
| `transactions` | 账单 | 单笔收支记录（核心事实表） |
| `budgets` | 预算 | 按月总预算或类目细分预算 |
| `families` | 家庭群组 | 多人协同记账 |
| `family_members` | 家庭成员 | 用户 ↔ 家庭多对多 |
| `ai_learning_rules` | AI 学习规则 | 关键词 → 类目映射 |
| `user_llm_credentials` | BYOK 凭证 | 用户 DeepSeek API Key（AES 加密） |
| `ai_chat_sessions` | AI 对话会话 | 独立聊天页会话 |
| `ai_chat_messages` | AI 对话消息 | LangChain Memory 持久化 |
| `ai_report_summaries` | AI 报告摘要 | LLM 解读文案 + RAG 索引 |
| `backups` | 数据备份 | 用户数据 JSON 快照 |

---

## 各表字段说明

### users（用户）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID，全库统一主键风格 |
| `username` | VARCHAR(50) UK | 登录账号，唯一 |
| `password_hash` | VARCHAR(255) | bcrypt 哈希，非明文 |
| `nickname` | VARCHAR(50) | 显示昵称 |
| `avatar` | VARCHAR(255) | 头像 URL |
| `currency` | VARCHAR(10) | 默认 `CNY` |
| `monthly_budget` | DECIMAL(12,2) | **默认月度总预算**：`GET /api/budgets` 的 `totalBudget` 读此字段；设置后持续有效直至再次修改，**非**仅当月 |

**与 `budgets` 表关系：**

- `users.monthly_budget` = 跨月默认总预算上限
- `budgets` 表按 `month`（`YYYY-MM`）存储**该月**明细；`category_id` 为空表示当月总预算快照；非空为**当月该类目**预算
- **类目预算行不会自动复制到下月**；新月份若无对应行，预算页仅显示总预算（来自 users）及当月已有类目行
| `consumption_preference` | TEXT | 消费习惯描述（AI 可选上下文） |
| `privacy_lock_enabled` | TINYINT(1) | 是否启用应用内隐私锁 |
| `privacy_lock_hash` | VARCHAR(255) | 隐私锁密码哈希 |
| `theme` | VARCHAR(10) | `light` / `dark` |
| `ai_model_primary` | VARCHAR(50) | 主力 AI 模型标识，默认 `glm-4-flash` |
| `created_at` / `updated_at` | TIMESTAMP | 创建/更新时间 |

### categories（类目）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `user_id` | VARCHAR(36) FK, 可空 | `NULL` + `is_system=1` 为系统全局类目；非空为用户自定义 |
| `parent_id` | VARCHAR(36) FK, 可空 | `NULL` = 一级类目；非空 = 叶子类目 |
| `name` | VARCHAR(50) | 类目名称 |
| `icon` | VARCHAR(50) | emoji 图标 |
| `color` | VARCHAR(20) | 十六进制色值，图表/标签展示 |
| `type` | ENUM | `expense` / `income` |
| `is_system` | TINYINT(1) | 是否系统预设（`initDb` 写入） |
| `sort_order` | INT | 排序权重 |

**设计要点：** 记账时选择**叶子类目**（`parent_id` 非空）。一级类目仅作分组展示。

### transactions（账单）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `user_id` | VARCHAR(36) FK | 记账人 |
| `family_id` | VARCHAR(36) FK, 可空 | `scope=family` 时关联家庭 |
| `category_id` | VARCHAR(36) FK | 叶子类目，删除受限（RESTRICT） |
| `amount` | DECIMAL(12,2) | 金额 |
| `type` | ENUM | `expense` 支出 / `income` 收入 |
| `scope` | ENUM | `personal` 个人 / `family` 家庭公共 |
| `note` | TEXT | 备注，AI 解析与学习关键词来源 |
| `image_url` | VARCHAR(255) | 票据图片（预留） |
| `transaction_date` | DATE | **业务日期**，报表按此聚合 |
| `deleted_at` | TIMESTAMP, 可空 | 软删除；非空表示已删除 |
| `created_at` / `updated_at` | TIMESTAMP | 记录创建/修改时间 |

**查询约定：** 列表与报表须加 `deleted_at IS NULL`。

### budgets（预算）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `user_id` | VARCHAR(36) FK, 可空 | 个人预算归属 |
| `family_id` | VARCHAR(36) FK, 可空 | 家庭预算归属 |
| `category_id` | VARCHAR(36) FK, 可空 | 非空表示类目细分预算 |
| `amount` | DECIMAL(12,2) | 预算金额 |
| `month` | VARCHAR(7) | 格式 `YYYY-MM` |

**三种粒度（应用层约定）：**

1. 月度总预算快照：`user_id` + `month`，`category_id` NULL（与 users.monthly_budget 可同步）
2. 类目预算：**仅当月** — `user_id` + `category_id` + `month`；下月无行则预算页不显示该类目预算
3. 家庭预算：`family_id` + `month`

### families（家庭群组）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `name` | VARCHAR(100) | 家庭名称 |
| `invite_code` | VARCHAR(20) UK | 邀请码，加入入口 |
| `admin_id` | VARCHAR(36) FK | 创建者/管理员 |
| `monthly_budget` | DECIMAL(12,2) | 家庭月预算（可选） |

### family_members（家庭成员）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `family_id` | VARCHAR(36) FK | 所属家庭 |
| `user_id` | VARCHAR(36) FK | 成员用户 |
| `role` | ENUM | `admin` / `member` |
| `joined_at` | TIMESTAMP | 加入时间 |

**约束：** `(family_id, user_id)` 唯一；业务层限制每家庭最多 10 人。

### ai_learning_rules（AI 学习规则）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `user_id` | VARCHAR(36) FK | 规则所属用户 |
| `keyword` | VARCHAR(100) | 匹配关键词（如备注中的「奶茶」） |
| `category_id` | VARCHAR(36) FK | 映射目标类目 |
| `enabled` | TINYINT(1) | 是否启用 |
| `hit_count` | INT | 命中次数统计 |

用户手动修正账单分类后，系统可提取关键词写入此表，供后续 AI/规则匹配。

### backups（数据备份）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | VARCHAR(36) PK | UUID |
| `user_id` | VARCHAR(36) FK | 备份所属用户 |
| `data_json` | LONGTEXT | 用户数据 JSON 快照 |
| `created_at` | TIMESTAMP | 备份时间 |

---

## 枚举类型

| 枚举 | 表.字段 | 值 | 含义 |
|------|---------|-----|------|
| `categories_type` | categories.type | `expense` | 支出类目 |
| | | `income` | 收入类目 |
| `transactions_type` | transactions.type | `expense` | 支出 |
| | | `income` | 收入 |
| `transactions_scope` | transactions.scope | `personal` | 仅个人统计 |
| | | `family` | 计入家庭公共消费 |
| `family_members_role` | family_members.role | `admin` | 家庭管理员 |
| | | `member` | 普通成员 |

---

## 索引

| 索引名 | 表 | 列 | 典型查询场景 |
|--------|-----|-----|--------------|
| `idx_transactions_user_date` | transactions | user_id, transaction_date | 账单列表、按日/月统计 |
| `idx_transactions_user_deleted_date` | transactions | user_id, deleted_at, transaction_date | 分页列表、月度统计（覆盖软删除过滤） |
| `idx_transactions_family` | transactions | family_id | 家庭账单筛选 |
| `idx_budgets_user_month` | budgets | user_id, month | 读取当月个人预算 |
| `idx_ai_rules_user` | ai_learning_rules | user_id, keyword | AI 关键词规则匹配 |
| `username` (UK) | users | username | 登录查用户 |
| `invite_code` (UK) | families | invite_code | 邀请码加入家庭 |
| `uk_family_user` (UK) | family_members | family_id, user_id | 防重复加入 |

外键列上的普通索引（如 `category_id`、`family_id`）由 DDL 隐式或显式创建，支撑 JOIN 与级联。

---

## 业务数据流

```
注册/登录 users
  → 读系统 categories（is_system = 1）
  → 记账 transactions（选叶子 category_id）
  → AI 解析 / 用户纠错 → ai_learning_rules
  → 报表聚合 transactions JOIN categories（deleted_at IS NULL）
  → 预算对比 budgets.amount vs SUM(transactions)
  → 可选 families + family_members 协同记账
  → 个人中心 backups 导出 JSON
```

### 典型 SQL 模式（报表）

`backend/src/routes/reports.ts` 中常见条件：

```sql
WHERE t.user_id = ? AND t.deleted_at IS NULL AND t.transaction_date BETWEEN ? AND ?
```

家庭统计 additionally 使用 `t.scope = 'family' AND t.family_id = ?`。

---

## 与代码模块映射

| 表 | 主要路由/服务 |
|----|---------------|
| users | `routes/auth.ts` |
| categories | `routes/categories.ts`, `config/categories.ts`, `scripts/initDb.ts` |
| transactions | `routes/transactions.ts` |
| budgets | `routes/budgets.ts` |
| families / family_members | `routes/families.ts` |
| ai_learning_rules | `routes/categories.ts`, `services/aiService.ts` |
| backups | `routes/reports.ts` |
| 跨表统计 | `routes/reports.ts` |

---

## 附录：系统预设类目

首次启动时 `initDb` 从 `backend/src/config/categories.ts` 的 `SYSTEM_CATEGORIES` 写入 `is_system=1` 记录。

| 一级类目 | 类型 | 叶子示例子项 |
|----------|------|--------------|
| 餐饮美食 | expense | 早餐、午餐、晚餐、奶茶、零食、聚餐 |
| 交通出行 | expense | 公交、地铁、打车、加油、停车、高速费 |
| 购物消费 | expense | 服饰、美妆、数码、日用品、饰品 |
| 居住房租 | expense | 房租、水电、燃气、物业费、网费 |
| 娱乐休闲 | expense | 电影、旅游、游戏、健身 |
| 医疗健康 | expense | 药品、体检、就医 |
| 人情往来 | expense | 红包、送礼、请客 |
| 收入 | income | 工资、红包、兼职、理财收益 |

完整关键词映射见 `CATEGORY_KEYWORDS`（同文件），供无云端 API Key 时的本地规则匹配。
