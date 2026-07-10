/**
 * 类目写入服务
 */
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/db.js';

export interface CreateCategoryInput {
  name: string;
  icon?: string;
  color?: string;
  type?: 'expense' | 'income';
  parentId?: string | null;
}

export interface UpdateCategoryInput {
  name?: string;
  icon?: string;
  color?: string;
}

export async function createCategory(userId: string, input: CreateCategoryInput) {
  const id = uuidv4();
  await prisma.categories.create({
    data: {
      id,
      user_id: userId,
      parent_id: input.parentId || null,
      name: input.name,
      icon: input.icon || '📦',
      color: input.color || '#36B37E',
      type: input.type || 'expense',
    },
  });
  return { id, name: input.name, type: input.type || 'expense', color: input.color || '#36B37E' };
}

export async function findUserCategoryByName(userId: string, name: string) {
  return prisma.categories.findFirst({
    where: {
      name,
      OR: [{ is_system: true }, { user_id: userId }],
    },
    select: { id: true, name: true, type: true, is_system: true, user_id: true },
  });
}

export async function updateCategory(userId: string, categoryId: string, input: UpdateCategoryInput) {
  const cat = await prisma.categories.findUnique({
    where: { id: categoryId },
    select: { user_id: true, is_system: true },
  });
  if (!cat) throw new Error('类目不存在');
  if (cat.is_system) throw new Error('系统类目不可修改');
  if (cat.user_id !== userId) throw new Error('类目不存在');

  await prisma.categories.update({
    where: { id: categoryId },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.icon !== undefined && { icon: input.icon }),
      ...(input.color !== undefined && { color: input.color }),
    },
  });
}

export async function deleteCategory(userId: string, categoryId: string) {
  const cat = await prisma.categories.findUnique({
    where: { id: categoryId },
    select: { user_id: true, is_system: true, name: true },
  });
  if (!cat) throw new Error('类目不存在');
  if (cat.is_system) throw new Error('系统类目不可删除');
  if (cat.user_id !== userId) throw new Error('类目不存在');

  await prisma.categories.delete({ where: { id: categoryId } });
  return { name: cat.name };
}
