-- AI 会话 context_json：跨轮槽位与 pending
ALTER TABLE ai_chat_sessions
  ADD COLUMN context_json JSON DEFAULT NULL;

-- 用户偏好：记账总是确认
ALTER TABLE users
  ADD COLUMN ai_always_confirm_record TINYINT(1) DEFAULT 0;
