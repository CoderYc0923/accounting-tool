/**
 * 家庭群组写入服务
 */
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';
import prisma from '../config/db.js';

function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function createFamily(
  userId: string,
  input: { name?: string; monthlyBudget?: number },
) {
  const id = uuidv4();
  const inviteCode = generateInviteCode();

  await query(
    'INSERT INTO families (id, name, invite_code, admin_id, monthly_budget) VALUES (?, ?, ?, ?, ?)',
    [id, input.name || '我的家庭', inviteCode, userId, input.monthlyBudget || 0],
  );
  await query('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [
    uuidv4(),
    id,
    userId,
    'admin',
  ]);

  return { id, inviteCode, name: input.name || '我的家庭' };
}

export async function updateFamilyName(userId: string, familyId: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('家庭名称不能为空');

  const family = await query<Array<{ admin_id: string }>>(
    'SELECT admin_id FROM families WHERE id = ?',
    [familyId],
  );
  if (family.length === 0) throw new Error('家庭不存在');
  if (family[0].admin_id !== userId) throw new Error('仅管理员可操作');

  await query('UPDATE families SET name = ? WHERE id = ?', [trimmed, familyId]);

  const rows = await query<
    Array<{
      id: string;
      name: string;
      invite_code: string;
      role: string;
      monthly_budget: number;
    }>
  >(
    `SELECT f.id, f.name, f.invite_code, f.monthly_budget, fm.role FROM families f
     JOIN family_members fm ON f.id = fm.family_id
     WHERE f.id = ? AND fm.user_id = ?`,
    [familyId, userId],
  );

  const row = rows[0];
  if (!row) throw new Error('家庭不存在');

  return {
    id: row.id,
    name: row.name,
    invite_code: row.invite_code,
    role: row.role,
    monthly_budget: row.monthly_budget,
  };
}

export async function joinFamily(userId: string, inviteCode: string) {
  const families = await query<Array<{ id: string; name: string }>>(
    'SELECT id, name FROM families WHERE invite_code = ?',
    [inviteCode.toUpperCase()],
  );
  if (families.length === 0) throw new Error('邀请码无效');

  const family = families[0];
  const existing = await query<Array<{ id: string }>>(
    'SELECT id FROM family_members WHERE family_id = ? AND user_id = ?',
    [family.id, userId],
  );
  if (existing.length > 0) throw new Error('已是家庭成员');

  const memberCount = await query<Array<{ cnt: number }>>(
    'SELECT COUNT(*) as cnt FROM family_members WHERE family_id = ?',
    [family.id],
  );
  if (memberCount[0]?.cnt >= 10) throw new Error('家庭成员已达上限');

  await query('INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)', [
    uuidv4(),
    family.id,
    userId,
    'member',
  ]);

  return { familyId: family.id, familyName: family.name };
}

export async function findFamilyMemberByNickname(familyId: string, nickname: string) {
  const members = await query<Array<{ user_id: string; nickname: string }>>(
    `SELECT fm.user_id, u.nickname FROM family_members fm
     JOIN users u ON fm.user_id = u.id
     WHERE fm.family_id = ? AND u.nickname LIKE ?`,
    [familyId, `%${nickname}%`],
  );
  return members;
}

export async function removeFamilyMember(adminUserId: string, familyId: string, memberUserId: string) {
  const family = await query<Array<{ admin_id: string }>>(
    'SELECT admin_id FROM families WHERE id = ?',
    [familyId],
  );
  if (family.length === 0) throw new Error('家庭不存在');
  if (family[0].admin_id !== adminUserId) throw new Error('仅管理员可操作');

  const member = await prisma.users.findUnique({
    where: { id: memberUserId },
    select: { nickname: true },
  });

  await query('DELETE FROM family_members WHERE family_id = ? AND user_id = ?', [
    familyId,
    memberUserId,
  ]);

  return { nickname: member?.nickname || memberUserId };
}
