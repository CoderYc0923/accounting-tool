/** BYOK 提供商 UI 配置 — 与 backend/src/config/byokProviders.ts 的 id 对齐 */
export type ByokProviderId = 'deepseek';

export interface ByokProviderUiConfig {
  id: ByokProviderId;
  displayName: string;
  description: string;
}

export const BYOK_PROVIDER_UI: ByokProviderUiConfig[] = [
  {
    id: 'deepseek',
    displayName: 'DeepSeek',
    description: '配置后可使用 DeepSeek 对话模型，费用由您在 DeepSeek 平台自行承担。',
  },
];

const MODEL_LABELS: Record<string, string> = {
  'glm-4-flash': '智谱 GLM-4-Flash（平台默认）',
  'deepseek-chat': 'DeepSeek Chat',
};

export function resolveModelDisplayName(modelId: string): string {
  return MODEL_LABELS[modelId] ?? modelId;
}

export function byokStatusTag(
  primaryModel: string,
  providers: Record<string, { configured: boolean; keyHint: string | null }>,
): string {
  if (primaryModel === 'deepseek-chat' && providers.deepseek?.keyHint) {
    return `已配置 ${providers.deepseek.keyHint}`;
  }
  if (primaryModel === 'deepseek-chat') {
    return '未配置 DeepSeek Key';
  }
  return '使用平台默认模型';
}
