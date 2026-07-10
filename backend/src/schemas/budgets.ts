import { z } from 'zod';

export const budgetMonthQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const setTotalBudgetBodySchema = z.object({
  amount: z.coerce.number().min(0),
});

export const setCategoryBudgetBodySchema = z.object({
  categoryId: z.string().uuid(),
  amount: z.coerce.number().min(0),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});
