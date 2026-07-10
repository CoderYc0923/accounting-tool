import { z } from 'zod';

export const createCategoryBodySchema = z.object({
  name: z.string().min(1).max(50),
  icon: z.string().max(50).optional(),
  color: z.string().max(20).optional(),
  type: z.enum(['expense', 'income']).optional(),
  parentId: z.string().uuid().nullable().optional(),
});

export const updateCategoryBodySchema = z.object({
  name: z.string().min(1).max(50).optional(),
  icon: z.string().max(50).optional(),
  color: z.string().max(20).optional(),
});

export const toggleRuleBodySchema = z.object({
  enabled: z.boolean(),
});
