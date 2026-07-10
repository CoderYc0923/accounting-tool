-- 已有库升级：新增 transactions 复合索引（覆盖列表查询与月度统计）
-- 执行: mysql -u root -p accounting_tool < database/migrations/001-add-transactions-composite-index.sql
-- 注意: MySQL 不支持 CREATE INDEX IF NOT EXISTS；若报 Duplicate key name 说明索引已存在，可忽略

USE accounting_tool;

CREATE INDEX idx_transactions_user_deleted_date
  ON transactions(user_id, deleted_at, transaction_date);
