/**
 * AI 路由请求体 zod 校验
 */
import { z } from 'zod';

export const chatBodySchema = z.object({
  message: z.string().min(1).max(2000),
  sessionId: z.string().uuid().optional(),
  stream: z.boolean().optional(),
  fallbackToPlatform: z.boolean().optional(),
});

export const quickChatBodySchema = z.object({
  message: z.string().min(1).max(500),
  contextType: z.enum(['general', 'report', 'budget']).optional(),
});

export const deepseekCredentialSchema = z.object({
  apiKey: z.string().min(10).max(200),
});

export const applyBudgetSchema = z.object({
  totalAmount: z.number().positive().optional(),
  categories: z
    .array(
      z.object({
        categoryName: z.string(),
        amount: z.number().positive(),
      }),
    )
    .optional(),
});

export const sessionIdParamSchema = z.object({
  id: z.string().uuid(),
});
