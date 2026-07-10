CREATE DATABASE IF NOT EXISTS accounting_tool DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE accounting_tool;

-- 用户：账号、资料、默认预算与偏好设置
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nickname VARCHAR(50) DEFAULT '',
  avatar VARCHAR(255) DEFAULT '',
  currency VARCHAR(10) DEFAULT 'CNY',
  monthly_budget DECIMAL(12,2) DEFAULT 0,
  consumption_preference TEXT,
  privacy_lock_enabled TINYINT(1) DEFAULT 0,
  privacy_lock_hash VARCHAR(255) DEFAULT NULL,
  theme VARCHAR(10) DEFAULT 'light',
  ai_model_primary VARCHAR(50) DEFAULT 'glm-4-flash',
  ai_always_confirm_record TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 家庭群组：邀请码加入、管理员
CREATE TABLE IF NOT EXISTS families (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  invite_code VARCHAR(20) NOT NULL UNIQUE,
  admin_id VARCHAR(36) NOT NULL,
  monthly_budget DECIMAL(12,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 家庭成员：用户与家庭多对多、角色
CREATE TABLE IF NOT EXISTS family_members (
  id VARCHAR(36) PRIMARY KEY,
  family_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  role ENUM('admin', 'member') DEFAULT 'member',
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_family_user (family_id, user_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 类目：二级树，系统预设 + 用户自定义
CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) DEFAULT NULL,
  parent_id VARCHAR(36) DEFAULT NULL,
  name VARCHAR(50) NOT NULL,
  icon VARCHAR(50) DEFAULT '📦',
  color VARCHAR(20) DEFAULT '#36B37E',
  type ENUM('expense', 'income') DEFAULT 'expense',
  is_system TINYINT(1) DEFAULT 0,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- AI 学习规则：关键词映射到类目
CREATE TABLE IF NOT EXISTS ai_learning_rules (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  keyword VARCHAR(100) NOT NULL,
  category_id VARCHAR(36) NOT NULL,
  enabled TINYINT(1) DEFAULT 1,
  hit_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- 预算：按月个人/家庭/类目细分
CREATE TABLE IF NOT EXISTS budgets (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) DEFAULT NULL,
  family_id VARCHAR(36) DEFAULT NULL,
  category_id VARCHAR(36) DEFAULT NULL,
  amount DECIMAL(12,2) NOT NULL,
  month VARCHAR(7) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- 账单：核心收支记录，支持软删除与家庭 scope
CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  family_id VARCHAR(36) DEFAULT NULL,
  category_id VARCHAR(36) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  type ENUM('expense', 'income') DEFAULT 'expense',
  scope ENUM('personal', 'family') DEFAULT 'personal',
  note TEXT,
  image_url VARCHAR(255) DEFAULT NULL,
  transaction_date DATE NOT NULL,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE SET NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
);

-- 数据备份：用户 JSON 快照
CREATE TABLE IF NOT EXISTS backups (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  data_json LONGTEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_transactions_user_date ON transactions(user_id, transaction_date);
CREATE INDEX idx_transactions_user_deleted_date ON transactions(user_id, deleted_at, transaction_date);
CREATE INDEX idx_transactions_family ON transactions(family_id);
CREATE INDEX idx_budgets_user_month ON budgets(user_id, month);
CREATE INDEX idx_ai_rules_user ON ai_learning_rules(user_id, keyword);

-- 用户 BYOK LLM 凭证（AES 加密存储）
CREATE TABLE IF NOT EXISTS user_llm_credentials (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  provider ENUM('deepseek') NOT NULL DEFAULT 'deepseek',
  encrypted_key TEXT NOT NULL,
  key_hint VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_provider (user_id, provider),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- AI 对话会话
CREATE TABLE IF NOT EXISTS ai_chat_sessions (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  title VARCHAR(200) DEFAULT '新对话',
  context_type ENUM('general', 'report', 'budget') DEFAULT 'general',
  context_json JSON DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- AI 对话消息（LangChain Memory 持久化）
CREATE TABLE IF NOT EXISTS ai_chat_messages (
  id VARCHAR(36) PRIMARY KEY,
  session_id VARCHAR(36) NOT NULL,
  role ENUM('user', 'assistant', 'system', 'tool') NOT NULL,
  content TEXT NOT NULL,
  tool_calls JSON DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES ai_chat_sessions(id) ON DELETE CASCADE
);

-- AI 报告摘要（RAG 跨会话引用）
CREATE TABLE IF NOT EXISTS ai_report_summaries (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  period VARCHAR(20) NOT NULL,
  summary_text TEXT NOT NULL,
  report_json JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_llm_credentials_user ON user_llm_credentials(user_id);
CREATE INDEX idx_ai_sessions_user ON ai_chat_sessions(user_id, updated_at);
CREATE INDEX idx_ai_messages_session ON ai_chat_messages(session_id, created_at);
CREATE INDEX idx_ai_reports_user ON ai_report_summaries(user_id, period);
