/**
 * BYOK 提供商注册表 — 新增模型时在此添加条目并配套 docs/guides/<provider>-byok-setup.md
 */
export const BYOK_PROVIDERS = {
  deepseek: {
    id: 'deepseek',
    displayName: 'DeepSeek',
    modelId: 'deepseek-chat',
    guideDocPath: '/docs/guides/deepseek-byok-setup.md',
    guideSteps: [
      '1. 访问 DeepSeek 开放平台注册并完成实名认证',
      '2. 在「API Keys」页面创建 Key（格式 sk-...，仅显示一次）',
      '3. 在本页粘贴 Key 并保存，界面仅显示掩码提示',
      '4. DeepSeek 按 Token 计费，详见平台定价页',
      '5. 可随时「清除 Key」恢复默认智谱模型',
    ],
  },
} as const;

export type ByokProviderId = keyof typeof BYOK_PROVIDERS;

export const BYOK_PROVIDER_IDS = Object.keys(BYOK_PROVIDERS) as ByokProviderId[];

export function getByokProvider(id: ByokProviderId) {
  return BYOK_PROVIDERS[id];
}

export function getByokGuideUrl(providerId: ByokProviderId): string {
  return BYOK_PROVIDERS[providerId].guideDocPath;
}

/** 解析 ai_model_primary 为界面展示名 */
export function resolveModelDisplayName(modelId: string): string {
  const provider = Object.values(BYOK_PROVIDERS).find((p) => p.modelId === modelId);
  if (provider) return `${provider.displayName} Chat`;
  if (modelId === 'glm-4-flash') return '智谱 GLM-4-Flash（平台默认）';
  return modelId;
}
