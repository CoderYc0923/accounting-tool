/**
 * ChatModel 工厂 — LangChain 模型接入
 * 职责：按用户偏好路由智谱 GLM-4-Flash（平台 Key）或 DeepSeek（BYOK）
 * Agent 链路：Orchestrator → 各 Agent → createChatModelForUser
 */
import { ChatOpenAI } from '@langchain/openai';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import prisma from '../../../config/db.js';
import { decryptApiKey } from '../../keyVault.js';
import { getByokGuideUrl } from '../../../config/byokProviders.js';

export type AiModelId = 'glm-4-flash' | 'deepseek-chat';

export interface CreateModelResult {
  model: BaseChatModel | null;
  modelId: AiModelId;
  usedFallback: boolean;
  fallbackReason?: string;
}

const ZHIPU_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4';
const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

/** 读取用户首选模型 */
async function getUserModelPreference(userId: string): Promise<AiModelId> {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { ai_model_primary: true },
  });
  const pref = user?.ai_model_primary;
  return pref === 'deepseek-chat' ? 'deepseek-chat' : 'glm-4-flash';
}

/** 从 user_llm_credentials 解密 DeepSeek Key */
async function getDeepSeekApiKey(userId: string): Promise<string | null> {
  const cred = await prisma.user_llm_credentials.findUnique({
    where: { user_id_provider: { user_id: userId, provider: 'deepseek' } },
    select: { encrypted_key: true },
  });
  if (!cred?.encrypted_key) return null;
  return decryptApiKey(cred.encrypted_key);
}

function createZhipuModel(): BaseChatModel | null {
  const apiKey = process.env.ZHIPU_API_KEY;
  if (!apiKey) return null;
  return new ChatOpenAI({
    model: 'glm-4-flash',
    apiKey,
    temperature: 0.2,
    configuration: { baseURL: ZHIPU_BASE_URL },
  });
}

function createDeepSeekModel(apiKey: string): BaseChatModel {
  return new ChatOpenAI({
    model: 'deepseek-chat',
    apiKey,
    temperature: 0.2,
    configuration: { baseURL: DEEPSEEK_BASE_URL },
  });
}

/**
 * 为用户创建 ChatModel，含 DeepSeek → 智谱降级链
 * @param forcePlatform 强制使用平台智谱（BYOK 不可用时）
 */
export async function createChatModelForUser(
  userId: string,
  options?: { forcePlatform?: boolean }
): Promise<CreateModelResult> {
  const preferred = await getUserModelPreference(userId);

  if (preferred === 'deepseek-chat' && !options?.forcePlatform) {
    const deepseekKey = await getDeepSeekApiKey(userId);
    if (deepseekKey) {
      return {
        model: createDeepSeekModel(deepseekKey),
        modelId: 'deepseek-chat',
        usedFallback: false,
      };
    }
    const zhipu = createZhipuModel();
    if (zhipu) {
      return {
        model: zhipu,
        modelId: 'glm-4-flash',
        usedFallback: true,
        fallbackReason: `未配置 DeepSeek Key，已降级智谱（接入教程：${getByokGuideUrl('deepseek')}）`,
      };
    }
    return {
      model: null,
      modelId: 'deepseek-chat',
      usedFallback: true,
      fallbackReason: `未配置 DeepSeek Key 且智谱不可用（接入教程：${getByokGuideUrl('deepseek')}）`,
    };
  }

  const zhipu = createZhipuModel();
  return {
    model: zhipu,
    modelId: 'glm-4-flash',
    usedFallback: false,
    fallbackReason: zhipu ? undefined : 'ZHIPU_API_KEY 未配置',
  };
}
