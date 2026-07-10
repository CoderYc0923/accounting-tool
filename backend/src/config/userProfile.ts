/**
 * 用户 profile 对外暴露字段（Prisma select）。
 * login/register 与 GET /profile 共用，避免字段不一致。
 */
export const userProfileSelect = {
  id: true,
  username: true,
  nickname: true,
  avatar: true,
  currency: true,
  monthly_budget: true,
  theme: true,
  privacy_lock_enabled: true,
  ai_model_primary: true,
  ai_always_confirm_record: true,
} as const;
