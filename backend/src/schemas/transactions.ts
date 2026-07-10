import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const parseTextBodySchema = z.object({
  text: z.string().min(1).max(500),
});

export const transactionListQuerySchema = paginationQuerySchema.extend({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  categoryId: z.string().uuid().optional(),
  type: z.enum(['expense', 'income']).optional(),
  keyword: z.string().max(100).optional(),
  scope: z.enum(['personal', 'family']).optional(),
});

export const createTransactionBodySchema = z.object({
  amount: z.coerce.number().positive(),
  categoryId: z.string().uuid(),
  type: z.enum(['expense', 'income']).default('expense'),
  note: z.string().max(500).default(''),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  scope: z.enum(['personal', 'family']).default('personal'),
  familyId: z.string().uuid().nullable().optional(),
  imageUrl: z.string().max(255).nullable().optional(),
  learnKeyword: z.string().max(100).optional(),
});

export const updateTransactionBodySchema = z.object({
  amount: z.coerce.number().positive().optional(),
  categoryId: z.string().uuid().optional(),
  type: z.enum(['expense', 'income']).optional(),
  note: z.string().max(500).optional(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  learnKeyword: z.string().max(100).optional(),
});
