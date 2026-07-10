import { z } from 'zod';

export const registerBodySchema = z.object({
  username: z.string().min(1).max(50),
  nickname: z.string().max(50).optional(),
  encryptedPassword: z.string().min(1),
});

export const loginBodySchema = z.object({
  username: z.string().min(1).max(50),
  encryptedPassword: z.string().min(1),
});

export const updateProfileBodySchema = z.object({
  nickname: z.string().max(50).optional(),
  avatar: z.string().max(255).optional(),
  currency: z.string().max(10).optional(),
  monthly_budget: z.coerce.number().min(0).optional(),
  theme: z.enum(['light', 'dark']).optional(),
  ai_model_primary: z.string().max(50).optional(),
  ai_always_confirm_record: z.boolean().optional(),
});

export const privacyLockBodySchema = z.object({
  enabled: z.boolean(),
  encryptedPassword: z.string().optional(),
});

export const verifyLockBodySchema = z.object({
  encryptedPassword: z.string().min(1),
});
