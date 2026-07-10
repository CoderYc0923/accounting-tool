## Context

AI 智能记账使用 **MySQL 8.x**，库名 `accounting_tool`，字符集 `utf8mb4`。表结构单一来源：

| 文件 | 用途 |
|------|------|
| `database/schema.sql` | Docker 首次初始化（`init/01-schema.sql`） |
| `backend/prisma/schema.prisma` | 应用运行时 ORM（Prisma + MariaDB adapter） |

后端通过 `prisma` 模型 API 与少量 `query()` 原始 SQL（报表统计）访问数据。

## Goals / Non-Goals

**Goals:**

- 读者 10 分钟内理解 8 张表及关系
- 说明每张表在业务中的角色与关键字段
- 解释设计决策（为何软删除、为何 budgets 同时支持 user/family/category）

**Non-Goals:**

- 不画物理部署图
- 不文档化 Prisma 代码生成细节

---

## 实体关系总览

```mermaid
erDiagram
  users ||--o{ transactions : records
  users ||--o{ categories : owns_custom
  users ||--o{ budgets : sets
  users ||--o{ ai_learning_rules : learns
  users ||--o{ backups : exports
  users ||--o{ family_members : joins
  users ||--o{ families : administers

  families ||--o{ family_members : has
  families ||--o{ transactions : shared_bills
  families ||--o{ budgets : family_budget

  categories ||--o{ categories : parent_child
  categories ||--o{ transactions : classifies
  categories ||--o{ budgets : category_cap
  categories ||--o{ ai_learning_rules : maps_keyword

  users {
    varchar id PK
    varchar username UK
    varchar password_hash
    decimal monthly_budget
  }

  transactions {
    varchar id PK
    varchar user_id FK
    varchar category_id FK
    decimal amount
    enum type
    enum scope
    date transaction_date
    timestamp deleted_at
  }

  categories {
    varchar id PK
    varchar parent_id FK
    tinyint is_system
    enum type
  }

  families {
    varchar id PK
    varchar invite_code UK
    varchar admin_id FK
  }
```

---

## 表职责速查

| 表 | 中文名 | 核心职责 |
|----|--------|----------|
| `users` | 用户 | 账号、资料、月度预算默认值、主题/隐私锁/AI 模型偏好 |
| `categories` | 类目 | 支出/收入分类，二级树（parent_id），系统预设 + 用户自定义 |
| `transactions` | 账单 | 单笔收支记录，关联用户、类目，可选家庭 scope |
| `budgets` | 预算 | 按月（`YYYY-MM`）的总预算或类目细分预算，个人或家庭 |
| `families` | 家庭群组 | 多人协同记账，邀请码加入 |
| `family_members` | 家庭成员 | 用户与家庭多对多，角色 admin/member |
| `ai_learning_rules` | AI 学习规则 | 用户纠正分类后沉淀的关键词 → 类目映射 |
| `backups` | 数据备份 | 用户导出 JSON 快照 |

---

## 各表设计说明

### 1. users（用户）

- **主键** `id`：UUID v4 字符串（36 字符），全库统一 ID 风格
- **username**：登录唯一标识；`password_hash` 存 bcrypt 哈希，非明文
- **monthly_budget**：用户级默认月预算，与 `budgets` 表按月记录可并存（profile 快捷设置 vs 预算模块细项）
- **privacy_lock_***：应用内二次锁定（与登录密码分离）
- **theme / ai_model_primary**：前端主题与 AI 主力模型偏好

### 2. categories（类目）

- **二级树**：`parent_id = NULL` 为一级（如「餐饮美食」），非空为叶子（如「奶茶」）
- **user_id = NULL + is_system = 1**：系统全局预设（`initDb` 从 `config/categories.ts` 写入）
- **user_id 非空**：用户自定义子类目
- **type**：`expense` | `income`，与账单 `transactions.type` 对应
- **删除策略**：子类目 `ON DELETE SET NULL`（parent 删除时子项 parent 置空）；被账单引用的类目 `RESTRICT` 防误删

### 3. transactions（账单）— 核心事实表

- **amount + type**：金额与收支方向
- **scope**：`personal`（仅个人统计）| `family`（计入家庭公共消费）
- **family_id**：scope=family 时关联家庭；个人账单可为 NULL
- **transaction_date**：业务日期（DATE），报表按此聚合，非 `created_at`
- **deleted_at**：软删除，列表/报表查询需 `deleted_at IS NULL`
- **索引** `idx_transactions_user_date`：按用户+日期查账单（首页、报表高频）

### 4. budgets（预算）

- **month**：`VARCHAR(7)` 格式 `YYYY-MM`，按月一条或多条
- **三种粒度**（互斥组合由应用层约定）：
  1. 总预算：`user_id` + `month`，`category_id` NULL
  2. 类目预算：`user_id` + `category_id` + `month`
  3. 家庭预算：`family_id` + `month`
- **与 users.monthly_budget**：profile 可写用户表字段；预算页写 `budgets` 表，实现时需理解两者关系

### 5. families / family_members（家庭）

- **families.invite_code**：唯一邀请码，加入家庭入口
- **families.admin_id**：创建者，通常也是 `family_members.role = admin`
- **family_members**：`(family_id, user_id)` 唯一，最多 10 人（业务层校验）
- 家庭消费统计：`transactions` 中 `scope=family` 且 `family_id` 匹配

### 6. ai_learning_rules（AI 学习）

- **keyword → category_id**：用户修改账单分类后，提取备注关键词写入
- **hit_count**：规则命中次数，用于类目管理页展示
- **enabled**：可关闭单条规则而不删除

### 7. backups（备份）

- **data_json**：LONGTEXT 存用户数据 JSON 快照，非文件路径
- 与用户 1:N，按 `created_at` 取最近备份

---

## 跨表业务链路

```
注册/登录 users
    → 读系统 categories（is_system）
    → 记账 transactions（选叶子 category_id）
    → AI 解析可写 ai_learning_rules
    → 报表聚合 transactions + categories
    → 预算对比 budgets.amount vs SUM(transactions)
    → 可选 families / family_members 协同
```

---

## 索引与查询约定

| 索引 | 表 | 用途 |
|------|-----|------|
| `idx_transactions_user_date` | transactions | 用户账单列表、按日统计 |
| `idx_transactions_family` | transactions | 家庭账单筛选 |
| `idx_budgets_user_month` | budgets | 当月预算读取 |
| `idx_ai_rules_user` | ai_learning_rules | 按用户+关键词匹配 AI 规则 |

报表路由（`reports.ts`）多使用 `query()` 联表 `transactions` + `categories`，条件均含 `deleted_at IS NULL`。

---

## 文档落地决策

### 1. 主文档路径 `database/SCHEMA.md`

- 与 `schema.sql` 同目录，作为「人类可读」权威说明
- 结构：概述 → ER 图 → 分表说明 → 枚举值 → 索引 → 与代码映射

### 2. README 导读

在「技术栈」或「快速开始」后增加链接，避免重复全文。

### 3. 代码注释（可选、最小）

`schema.sql` 各 `CREATE TABLE` 上方一行中文表意；Prisma model 上方 1 行 `///` 注释指向 SCHEMA.md。

---

## Risks / Trade-offs

- **[Risk] schema.sql 与 Prisma 漂移** → 文档注明「变更须双处同步」；tasks 要求对照检查
- **[Trade-off] 不自动生成 ER 图** → 手写 Mermaid，表变更时人工更新 SCHEMA.md

## Open Questions

- 是否在 SCHEMA.md 附录列出 `SYSTEM_CATEGORIES` 预设树 — 建议附录简表，详情仍见 `categories.ts`
