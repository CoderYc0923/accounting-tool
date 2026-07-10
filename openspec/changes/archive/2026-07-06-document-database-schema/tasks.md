## 1. 主文档编写（database/）

- [x] 1.1 创建 `database/SCHEMA.md`：概述、ER 图（Mermaid）、8 表分节说明
- [x] 1.2 补充枚举说明：`transactions_type`、`transactions_scope`、`categories_type`、`family_members_role`
- [x] 1.3 补充索引章节与「业务链路 / 典型查询」说明
- [x] 1.4 附录：系统预设类目说明（引用 `backend/src/config/categories.ts`）

## 2. 项目导读（README.md）

- [x] 2.1 在 README 增加「数据库与表结构」小节，链接 `database/SCHEMA.md`
- [x] 2.2 简要说明 `schema.sql`（Docker 初始化）与 `prisma/schema.prisma`（运行时 ORM）的关系

## 3. 可选代码注释

- [x] 3.1 在 `database/schema.sql` 各表 `CREATE TABLE` 前增加一行中文表注释（与 SCHEMA.md 一致）
- [x] 3.2 在 `backend/prisma/schema.prisma` 各 model 上方增加 `///` 单行说明（可选）

## 4. 验收

- [x] 4.1 人工对照 `schema.sql` 与 SCHEMA.md 字段/表名一致
- [x] 4.2 确认未修改任何 CREATE TABLE 列定义或外键行为（除注释外）
