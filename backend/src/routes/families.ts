/**

 * 家庭群组（挂载于 /api/families）。

 * 创建者即 admin；成员通过邀请码加入，上限 10 人。

 */

import { Router } from 'express';

import { v4 as uuidv4 } from 'uuid';

import { query } from '../config/db.js';

import { authMiddleware, AuthRequest } from '../middleware/auth.js';

import {

  createFamilyBodySchema,

  familyIdParamSchema,

  familyMemberParamsSchema,

  joinFamilyBodySchema,

  updateFamilyBodySchema,

} from '../schemas/families.js';

import { createFamily, updateFamilyName } from '../services/familyService.js';

import { validateBody, validateParams } from '../schemas/validate.js';

import { monthDateRange } from '../utils/dateRange.js';



const router = Router();



function generateInviteCode() {

  return Math.random().toString(36).substring(2, 8).toUpperCase();

}



async function assertFamilyMember(familyId: string, userId: string): Promise<boolean> {

  const rows = await query<{ id: string }[]>(

    'SELECT id FROM family_members WHERE family_id = ? AND user_id = ?',

    [familyId, userId]

  );

  return rows.length > 0;

}



router.get('/my', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const families = await query(

      `SELECT f.*, fm.role FROM families f

       JOIN family_members fm ON f.id = fm.family_id

       WHERE fm.user_id = ?`,

      [req.userId]

    );

    res.json(families);

  } catch (err) {

    next(err);

  }

});



router.post('/', authMiddleware, validateBody(createFamilyBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { name, monthlyBudget } = req.body;

    const id = uuidv4();

    const inviteCode = generateInviteCode();



    await query(

      'INSERT INTO families (id, name, invite_code, admin_id, monthly_budget) VALUES (?, ?, ?, ?, ?)',

      [id, name || '我的家庭', inviteCode, req.userId, monthlyBudget || 0]

    );

    await query(

      'INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)',

      [uuidv4(), id, req.userId, 'admin']

    );



    res.json({ id, inviteCode, message: '家庭群组创建成功' });

  } catch (err) {

    next(err);

  }

});



router.patch('/:id', authMiddleware, validateParams(familyIdParamSchema), validateBody(updateFamilyBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { id } = req.params;

    const { name } = req.body;

    const updated = await updateFamilyName(req.userId!, id, name);

    res.json(updated);

  } catch (err) {

    const message = err instanceof Error ? err.message : '更新失败';

    if (message === '仅管理员可操作') {

      return res.status(403).json({ message });

    }

    if (message === '家庭不存在') {

      return res.status(404).json({ message });

    }

    next(err);

  }

});



router.post('/join', authMiddleware, validateBody(joinFamilyBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { inviteCode } = req.body;

    const families = await query<{ id: string; name: string }[]>(

      'SELECT id, name FROM families WHERE invite_code = ?',

      [inviteCode.toUpperCase()]

    );

    if (families.length === 0) {

      return res.status(404).json({ message: '邀请码无效' });

    }



    const family = families[0];

    const existing = await query<{ id: string }[]>(

      'SELECT id FROM family_members WHERE family_id = ? AND user_id = ?',

      [family.id, req.userId]

    );

    if (existing.length > 0) {

      return res.status(400).json({ message: '已是家庭成员' });

    }



    const memberCount = await query<{ cnt: number }[]>(

      'SELECT COUNT(*) as cnt FROM family_members WHERE family_id = ?',

      [family.id]

    );

    if (memberCount[0]?.cnt >= 10) {

      return res.status(400).json({ message: '家庭成员已达上限' });

    }



    await query(

      'INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)',

      [uuidv4(), family.id, req.userId, 'member']

    );



    res.json({ familyId: family.id, name: family.name, message: '加入成功' });

  } catch (err) {

    next(err);

  }

});



router.get('/:id/members', authMiddleware, validateParams(familyIdParamSchema), async (req: AuthRequest, res, next) => {

  try {

    const { id } = req.params;

    if (!(await assertFamilyMember(id, req.userId!))) {

      return res.status(404).json({ message: '家庭不存在' });

    }



    const members = await query(

      `SELECT fm.*, u.nickname, u.username, u.avatar FROM family_members fm

       JOIN users u ON fm.user_id = u.id

       WHERE fm.family_id = ?`,

      [id]

    );

    res.json(members);

  } catch (err) {

    next(err);

  }

});



router.delete('/:id/members/:userId', authMiddleware, validateParams(familyMemberParamsSchema), async (req: AuthRequest, res, next) => {

  try {

    const { id, userId } = req.params;

    const family = await query<{ admin_id: string }[]>(

      'SELECT admin_id FROM families WHERE id = ?',

      [id]

    );

    if (family.length === 0) return res.status(404).json({ message: '家庭不存在' });

    if (family[0].admin_id !== req.userId) {

      return res.status(403).json({ message: '仅管理员可操作' });

    }



    await query('DELETE FROM family_members WHERE family_id = ? AND user_id = ?', [id, userId]);

    res.json({ message: '成员已移除' });

  } catch (err) {

    next(err);

  }

});



router.get('/:id/stats', authMiddleware, validateParams(familyIdParamSchema), async (req: AuthRequest, res, next) => {

  try {

    const { id } = req.params;

    if (!(await assertFamilyMember(id, req.userId!))) {

      return res.status(404).json({ message: '家庭不存在' });

    }



    const now = new Date();

    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const { start, end } = monthDateRange(month);



    const memberStats = await query(

      `SELECT u.nickname, u.id as user_id,

        COALESCE(SUM(CASE WHEN t.scope = 'personal' THEN t.amount ELSE 0 END), 0) as personal_expense,

        COALESCE(SUM(CASE WHEN t.scope = 'family' THEN t.amount ELSE 0 END), 0) as family_expense

       FROM family_members fm

       JOIN users u ON fm.user_id = u.id

       LEFT JOIN transactions t ON t.user_id = u.id AND t.type = 'expense' AND t.deleted_at IS NULL

         AND t.transaction_date >= ? AND t.transaction_date < ?

       WHERE fm.family_id = ?

       GROUP BY u.id, u.nickname`,

      [start, end, id]

    );



    const familyTotal = await query<{ total: number }[]>(

      `SELECT COALESCE(SUM(amount), 0) as total FROM transactions

       WHERE family_id = ? AND scope = 'family' AND type = 'expense' AND deleted_at IS NULL

       AND transaction_date >= ? AND transaction_date < ?`,

      [id, start, end]

    );



    res.json({

      month,

      memberStats,

      familyTotalExpense: Number(familyTotal[0]?.total || 0),

    });

  } catch (err) {

    next(err);

  }

});



export default router;

