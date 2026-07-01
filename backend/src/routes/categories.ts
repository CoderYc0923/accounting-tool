import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/db.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const rows = await prisma.categories.findMany({
      where: {
        OR: [{ is_system: true }, { user_id: req.userId }],
      },
      orderBy: [{ is_system: 'desc' }, { sort_order: 'asc' }],
    });
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { name, icon, color, type, parentId } = req.body;
    if (!name) return res.status(400).json({ message: '类目名称不能为空' });

    const id = uuidv4();
    await prisma.categories.create({
      data: {
        id,
        user_id: req.userId,
        parent_id: parentId || null,
        name,
        icon: icon || '📦',
        color: color || '#36B37E',
        type: type || 'expense',
      },
    });
    res.json({ id, message: '创建成功' });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const { name, icon, color } = req.body;

    const cat = await prisma.categories.findUnique({
      where: { id },
      select: { user_id: true, is_system: true },
    });
    if (!cat) return res.status(404).json({ message: '类目不存在' });
    if (cat.is_system) return res.status(403).json({ message: '系统类目不可修改' });
    if (cat.user_id !== req.userId) return res.status(403).json({ message: '无权修改' });

    await prisma.categories.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(icon !== undefined && { icon }),
        ...(color !== undefined && { color }),
      },
    });
    res.json({ message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const cat = await prisma.categories.findUnique({
      where: { id },
      select: { user_id: true, is_system: true },
    });
    if (!cat) return res.status(404).json({ message: '类目不存在' });
    if (cat.is_system) return res.status(403).json({ message: '系统类目不可删除' });
    if (cat.user_id !== req.userId) return res.status(403).json({ message: '无权删除' });

    await prisma.categories.delete({ where: { id } });
    res.json({ message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

router.get('/learning-rules', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const rows = await prisma.ai_learning_rules.findMany({
      where: { user_id: req.userId },
      include: { categories: { select: { name: true } } },
      orderBy: { hit_count: 'desc' },
    });
    res.json(
      rows.map((r) => ({
        ...r,
        category_name: r.categories.name,
        categories: undefined,
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.put('/learning-rules/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const { enabled } = req.body;
    await prisma.ai_learning_rules.updateMany({
      where: { id, user_id: req.userId },
      data: { enabled: !!enabled },
    });
    res.json({ message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

router.delete('/learning-rules/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    await prisma.ai_learning_rules.deleteMany({
      where: { id, user_id: req.userId },
    });
    res.json({ message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

export default router;
