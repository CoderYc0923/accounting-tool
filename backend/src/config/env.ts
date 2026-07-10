/**
 * 环境变量校验与导出。
 * 生产环境 JWT_SECRET 必填且 ≥ 32 字符，缺失则 fail-fast。
 */
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  JWT_SECRET: z.string().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().default(3307),
  DB_USER: z.string().default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().default('accounting_tool'),
  DATABASE_URL: z.string().optional(),
  ZHIPU_API_KEY: z.string().optional(),
  CHROMA_URL: z.string().default('http://localhost:8000'),
  AI_KEY_ENCRYPTION_SECRET: z.string().optional(),
  AI_CHAT_MEMORY_WINDOW: z.coerce.number().int().min(1).default(20),
  AI_CHAT_RETENTION_DAYS: z.coerce.number().int().min(0).default(90),
  AI_PENDING_TTL_MINUTES: z.coerce.number().int().min(1).default(45),
  AI_TOPIC_TTL_MINUTES: z.coerce.number().int().min(1).default(45),
  AI_USE_PIPELINE: z.string().optional(),
  AI_CONTEXT_PARSE_LLM: z.string().optional(),
  AI_USE_KERNEL: z.string().optional(),
  AI_COMPOSER_POLISH: z.string().optional(),
  AI_PLANNER_ENABLED: z.string().optional(),
  AI_USE_MULTI_PLAN: z.string().optional(),
  AI_SEMANTIC_MATCHER: z.string().optional(),
  AI_SEMANTIC_THRESHOLD: z.coerce.number().min(0).max(1).optional(),
  AI_SEMANTIC_AMBIGUITY_MARGIN: z.coerce.number().min(0).max(1).optional(),
  AI_SEMANTIC_LEARN_DAILY_MAX: z.coerce.number().int().min(0).optional(),
});

function loadEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('环境变量校验失败:', result.error.flatten().fieldErrors);
    process.exit(1);
  }

  const data = result.data;
  const isProd = data.NODE_ENV === 'production';

  if (isProd) {
    if (!data.JWT_SECRET || data.JWT_SECRET.length < 32) {
      console.error('生产环境 JWT_SECRET 必填且至少 32 字符');
      process.exit(1);
    }
    if (!data.AI_KEY_ENCRYPTION_SECRET || data.AI_KEY_ENCRYPTION_SECRET.length < 32) {
      console.error('生产环境 AI_KEY_ENCRYPTION_SECRET 必填且至少 32 字符');
      process.exit(1);
    }
  } else if (!data.JWT_SECRET) {
    console.warn('[env] 开发环境未设置 JWT_SECRET，使用默认值（切勿用于生产）');
  }

  return {
    ...data,
    isProd,
    jwtSecret: data.JWT_SECRET || 'dev-secret-not-for-production',
    aiKeyEncryptionSecret:
      data.AI_KEY_ENCRYPTION_SECRET || 'dev-only-change-me-32-chars-min!!',
    chromaUrl: data.CHROMA_URL,
    zhipuApiKey: data.ZHIPU_API_KEY || '',
    corsOrigins: data.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
    aiChatMemoryWindow: data.AI_CHAT_MEMORY_WINDOW,
    aiChatRetentionDays: data.AI_CHAT_RETENTION_DAYS,
    aiPendingTtlMinutes: data.AI_PENDING_TTL_MINUTES,
    aiTopicTtlMinutes: data.AI_TOPIC_TTL_MINUTES,
    aiUsePipeline: data.AI_USE_PIPELINE !== 'false' && data.AI_USE_PIPELINE !== '0',
    aiContextParseLlm: data.AI_CONTEXT_PARSE_LLM === 'true' || data.AI_CONTEXT_PARSE_LLM === '1',
    aiUseKernel: data.AI_USE_KERNEL !== 'false' && data.AI_USE_KERNEL !== '0',
    aiComposerPolish: data.AI_COMPOSER_POLISH === 'true' || data.AI_COMPOSER_POLISH === '1',
    aiPlannerEnabled: data.AI_PLANNER_ENABLED !== 'false' && data.AI_PLANNER_ENABLED !== '0',
    aiUseMultiPlan: data.AI_USE_MULTI_PLAN !== 'false' && data.AI_USE_MULTI_PLAN !== '0',
    aiSemanticMatcher: data.AI_SEMANTIC_MATCHER !== 'false' && data.AI_SEMANTIC_MATCHER !== '0',
    aiSemanticThreshold: data.AI_SEMANTIC_THRESHOLD ?? 0.72,
    aiSemanticAmbiguityMargin: data.AI_SEMANTIC_AMBIGUITY_MARGIN ?? 0.05,
    aiSemanticLearnDailyMax: data.AI_SEMANTIC_LEARN_DAILY_MAX ?? 20,
    nodeEnv: data.NODE_ENV,
  };
}

export const env = loadEnv();
