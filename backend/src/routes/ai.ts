/**
 * AI API 路由 — chat、sessions、credentials、reindex、budget-suggestions
 * 挂载于 /api/ai，独立 rate limit
 */
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/db.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../schemas/validate.js';
import {
  chatBodySchema,
  quickChatBodySchema,
  deepseekCredentialSchema,
  applyBudgetSchema,
  sessionIdParamSchema,
} from '../schemas/ai.js';
import { chatPaginationQuerySchema, paginationQuerySchema } from '../schemas/common.js';
import {
  orchestrateChat,
  orchestrateChatStream,
  orchestrateBudgetSuggestion,
  orchestrateReindex,
} from '../ai/orchestrator.js';
import { encryptApiKey, maskApiKey } from '../ai/keyVault.js';
import { ensureSession } from '../ai/langchain/memory/prismaMessageHistory.js';
import {
  BYOK_PROVIDER_IDS,
  BYOK_PROVIDERS,
  type ByokProviderId,
} from '../config/byokProviders.js';

const router = Router();

router.post('/chat', authMiddleware, validateBody(chatBodySchema), async (req: AuthRequest, res, next) => {
  try {
    const { message, sessionId, stream, fallbackToPlatform } = req.body;
    const userId = req.userId!;

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      for await (const chunk of orchestrateChatStream(userId, message, { sessionId, fallbackToPlatform })) {
        res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      }
      res.end();
      return;
    }

    const result = await orchestrateChat(userId, message, { sessionId, fallbackToPlatform });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/chat/quick', authMiddleware, validateBody(quickChatBodySchema), async (req: AuthRequest, res, next) => {
  try {
    const { message, contextType } = req.body;
    const sessionId = await ensureSession(req.userId!, undefined, contextType || 'general');
    const result = await orchestrateChat(req.userId!, message, { sessionId, fallbackToPlatform: true });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/chat/sessions', authMiddleware, validateQuery(paginationQuerySchema), async (req: AuthRequest, res, next) => {
  try {
    const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
    const where = { user_id: req.userId! };

    const [total, sessions] = await Promise.all([
      prisma.ai_chat_sessions.count({ where }),
      prisma.ai_chat_sessions.findMany({
        where,
        orderBy: { updated_at: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true, title: true, context_type: true, created_at: true, updated_at: true },
      }),
    ]);

    res.json({ total, page, pageSize, data: sessions });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/chat/sessions/:id/messages',
  authMiddleware,
  validateParams(sessionIdParamSchema),
  validateQuery(chatPaginationQuerySchema),
  async (req: AuthRequest, res, next) => {
    try {
      const session = await prisma.ai_chat_sessions.findFirst({
        where: { id: req.params.id, user_id: req.userId! },
      });
      if (!session) return res.status(404).json({ message: '会话不存在' });

      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const where = { session_id: req.params.id };

      const [total, messages] = await Promise.all([
        prisma.ai_chat_messages.count({ where }),
        prisma.ai_chat_messages.findMany({
          where,
          orderBy: { created_at: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: { id: true, role: true, content: true, created_at: true },
        }),
      ]);

      res.json({ total, page, pageSize, data: messages });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  '/chat/sessions/:id',
  authMiddleware,
  validateParams(sessionIdParamSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const session = await prisma.ai_chat_sessions.findFirst({
        where: { id: req.params.id, user_id: req.userId! },
      });
      if (!session) return res.status(404).json({ message: '会话不存在' });

      await prisma.ai_chat_sessions.delete({ where: { id: req.params.id } });
      res.json({ message: '已删除' });
    } catch (err) {
      next(err);
    }
  },
);

router.put(
  '/credentials/deepseek',
  authMiddleware,
  validateBody(deepseekCredentialSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const { apiKey } = req.body;
      const encrypted = encryptApiKey(apiKey);
      const hint = maskApiKey(apiKey);
      const userId = req.userId!;

      const existing = await prisma.user_llm_credentials.findUnique({
        where: { user_id_provider: { user_id: userId, provider: 'deepseek' } },
      });

      if (existing) {
        await prisma.user_llm_credentials.update({
          where: { id: existing.id },
          data: { encrypted_key: encrypted, key_hint: hint },
        });
      } else {
        await prisma.user_llm_credentials.create({
          data: {
            id: uuidv4(),
            user_id: userId,
            provider: 'deepseek',
            encrypted_key: encrypted,
            key_hint: hint,
          },
        });
      }

      await prisma.users.update({
        where: { id: userId },
        data: { ai_model_primary: 'deepseek-chat' },
      });

      res.json({ message: 'DeepSeek Key 已保存', keyHint: hint });
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/credentials/deepseek', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    await prisma.user_llm_credentials.deleteMany({
      where: { user_id: req.userId!, provider: 'deepseek' },
    });
    await prisma.users.update({
      where: { id: req.userId! },
      data: { ai_model_primary: 'glm-4-flash' },
    });
    res.json({ message: 'DeepSeek Key 已清除' });
  } catch (err) {
    next(err);
  }
});

router.get('/credentials/status', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const [user, creds] = await Promise.all([
      prisma.users.findUnique({
        where: { id: req.userId! },
        select: { ai_model_primary: true },
      }),
      prisma.user_llm_credentials.findMany({
        where: { user_id: req.userId!, provider: { in: [...BYOK_PROVIDER_IDS] } },
        select: { provider: true, key_hint: true, updated_at: true },
      }),
    ]);

    const credByProvider = Object.fromEntries(creds.map((c) => [c.provider, c]));

    const providers = Object.fromEntries(
      BYOK_PROVIDER_IDS.map((id) => {
        const meta = BYOK_PROVIDERS[id];
        const cred = credByProvider[id];
        return [
          id,
          {
            configured: !!cred,
            keyHint: cred?.key_hint ?? null,
            updatedAt: cred?.updated_at ?? null,
            guideUrl: meta.guideDocPath,
            guideSteps: [...meta.guideSteps],
          },
        ];
      }),
    ) as Record<
      ByokProviderId,
      {
        configured: boolean;
        keyHint: string | null;
        updatedAt: Date | null;
        guideUrl: string;
        guideSteps: string[];
      }
    >;

    res.json({
      primaryModel: user?.ai_model_primary || 'glm-4-flash',
      providers,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/budget-suggestions', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const suggestion = await orchestrateBudgetSuggestion(req.userId!);
    res.json(suggestion);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/budget-suggestions/apply',
  authMiddleware,
  validateBody(applyBudgetSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const { totalAmount, categories } = req.body;
      const userId = req.userId!;
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      if (totalAmount) {
        await prisma.users.update({
          where: { id: userId },
          data: { monthly_budget: totalAmount },
        });
        const existing = await prisma.budgets.findFirst({
          where: { user_id: userId, month, category_id: null, family_id: null },
        });
        if (existing) {
          await prisma.budgets.update({ where: { id: existing.id }, data: { amount: totalAmount } });
        } else {
          await prisma.budgets.create({
            data: { id: uuidv4(), user_id: userId, amount: totalAmount, month },
          });
        }
      }

      if (categories?.length) {
        for (const cat of categories) {
          const category = await prisma.categories.findFirst({
            where: {
              name: cat.categoryName,
              OR: [{ is_system: true }, { user_id: userId }],
            },
          });
          if (!category) continue;
          const existing = await prisma.budgets.findFirst({
            where: { user_id: userId, month, category_id: category.id },
          });
          if (existing) {
            await prisma.budgets.update({ where: { id: existing.id }, data: { amount: cat.amount } });
          } else {
            await prisma.budgets.create({
              data: {
                id: uuidv4(),
                user_id: userId,
                category_id: category.id,
                amount: cat.amount,
                month,
              },
            });
          }
        }
      }

      res.json({ message: '预算建议已采纳' });
    } catch (err) {
      next(err);
    }
  },
);

router.post('/reindex', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const count = await orchestrateReindex(req.userId!);
    res.json({ message: '索引完成', indexed: count });
  } catch (err) {
    next(err);
  }
});

export default router;
