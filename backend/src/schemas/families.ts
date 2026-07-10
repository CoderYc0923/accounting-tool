import { z } from 'zod';

export const createFamilyBodySchema = z.object({
  name: z.string().max(100).optional(),
  monthlyBudget: z.coerce.number().min(0).optional(),
});

export const updateFamilyBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
});

export const joinFamilyBodySchema = z.object({
  inviteCode: z.string().min(1).max(20),
});

export const familyIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const familyMemberParamsSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
});
