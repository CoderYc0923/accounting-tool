/**
 * 启动时写入系统预设类目（见 config/categories.ts）。
 * 若已有 is_system 记录则跳过，保证幂等。
 */
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/db.js';
import { SYSTEM_CATEGORIES } from '../config/categories.js';
import { logger } from '../utils/logger.js';

export async function initSystemCategories() {
  const count = await prisma.categories.count({
    where: { is_system: true },
  });
  if (count > 0) return;

  for (let i = 0; i < SYSTEM_CATEGORIES.length; i++) {
    const cat = SYSTEM_CATEGORIES[i];
    const parentId = uuidv4();
    await prisma.categories.create({
      data: {
        id: parentId,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        type: cat.type,
        is_system: true,
        sort_order: i,
      },
    });
    for (let j = 0; j < cat.children.length; j++) {
      await prisma.categories.create({
        data: {
          id: uuidv4(),
          parent_id: parentId,
          name: cat.children[j],
          icon: cat.icon,
          color: cat.color,
          type: cat.type,
          is_system: true,
          sort_order: j,
        },
      });
    }
  }
  logger.info('System categories initialized');
}
