/**

 * 认证相关 API（挂载于 /api/auth）。

 * 安全模型：传输层 RSA-OAEP 加密密码 → 服务端解密 → bcrypt 哈希比对/存储 → JWT 会话。

 * 明文 password 字段一律拒绝。

 */

import { Router } from 'express';

import bcrypt from 'bcryptjs';

import jwt from 'jsonwebtoken';

import { v4 as uuidv4 } from 'uuid';

import prisma from '../config/db.js';

import { env } from '../config/env.js';

import { userProfileSelect } from '../config/userProfile.js';

import { authMiddleware, AuthRequest } from '../middleware/auth.js';

import {

  loginBodySchema,

  privacyLockBodySchema,

  registerBodySchema,

  updateProfileBodySchema,

  verifyLockBodySchema,

} from '../schemas/auth.js';

import { validateBody } from '../schemas/validate.js';

import { getPublicKey, isPasswordCryptoReady } from '../services/passwordCryptoService.js';

import { requireDecryptedPassword } from '../utils/passwordCryptoHttp.js';



const router = Router();



/** GET /public-key — 前端登录前拉取 RSA 公钥（Base64 SPKI），无需鉴权 */

router.get('/public-key', (_req, res) => {

  if (!isPasswordCryptoReady()) {

    return res.status(503).json({ message: '密码加密服务未就绪，请配置 RSA 私钥' });

  }

  try {

    res.json({ publicKey: getPublicKey() });

  } catch {

    return res.status(503).json({ message: '密码加密服务未就绪，请配置 RSA 私钥' });

  }

});



router.post('/register', validateBody(registerBodySchema), async (req, res, next) => {

  try {

    const { username, nickname } = req.body;

    const password = requireDecryptedPassword(req.body, res);

    if (password === null) return;



    if (password.length < 6) {

      return res.status(400).json({ message: '密码至少6位' });

    }



    const existing = await prisma.users.findUnique({

      where: { username },

      select: { id: true },

    });

    if (existing) {

      return res.status(400).json({ message: '用户名已存在' });

    }



    const id = uuidv4();

    const hash = await bcrypt.hash(password, 10);

    await prisma.users.create({

      data: {

        id,

        username,

        password_hash: hash,

        nickname: nickname || username,

      },

    });



    const user = await prisma.users.findUnique({

      where: { id },

      select: userProfileSelect,

    });

    if (!user) {

      return res.status(500).json({ message: '注册失败' });

    }



    const token = jwt.sign({ userId: id }, env.jwtSecret, { expiresIn: '30d' });

    res.json({ token, user });

  } catch (err) {

    next(err);

  }

});



router.post('/login', validateBody(loginBodySchema), async (req, res, next) => {

  try {

    const { username } = req.body;

    const password = requireDecryptedPassword(req.body, res);

    if (password === null) return;



    const user = await prisma.users.findUnique({

      where: { username },

      select: { ...userProfileSelect, password_hash: true },

    });



    if (!user) {

      return res.status(401).json({ message: '用户名或密码错误' });

    }



    const valid = await bcrypt.compare(password, user.password_hash);

    if (!valid) {

      return res.status(401).json({ message: '用户名或密码错误' });

    }



    const token = jwt.sign({ userId: user.id }, env.jwtSecret, { expiresIn: '30d' });

    const { password_hash: _removed, ...profile } = user;

    res.json({ token, user: profile });

  } catch (err) {

    next(err);

  }

});



router.get('/profile', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const user = await prisma.users.findUnique({

      where: { id: req.userId },

      select: userProfileSelect,

    });



    if (!user) {

      return res.status(404).json({ message: '用户不存在' });

    }

    res.json(user);

  } catch (err) {

    next(err);

  }

});



router.put('/profile', authMiddleware, validateBody(updateProfileBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { nickname, avatar, currency, monthly_budget, theme, ai_model_primary, ai_always_confirm_record } = req.body;

    await prisma.users.update({

      where: { id: req.userId },

      data: {

        ...(nickname !== undefined && { nickname }),

        ...(avatar !== undefined && { avatar }),

        ...(currency !== undefined && { currency }),

        ...(monthly_budget !== undefined && { monthly_budget }),

        ...(theme !== undefined && { theme }),

        ...(ai_model_primary !== undefined && { ai_model_primary }),

        ...(ai_always_confirm_record !== undefined && { ai_always_confirm_record }),

      },

    });

    res.json({ message: '更新成功' });

  } catch (err) {

    next(err);

  }

});



router.post('/privacy-lock', authMiddleware, validateBody(privacyLockBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { enabled } = req.body;

    if (enabled) {

      const password = requireDecryptedPassword(req.body, res);

      if (password === null) return;

      const hash = await bcrypt.hash(password, 10);

      await prisma.users.update({

        where: { id: req.userId },

        data: { privacy_lock_enabled: true, privacy_lock_hash: hash },

      });

    } else {

      await prisma.users.update({

        where: { id: req.userId },

        data: { privacy_lock_enabled: false, privacy_lock_hash: null },

      });

    }

    res.json({ message: '隐私锁设置成功' });

  } catch (err) {

    next(err);

  }

});



router.post('/verify-lock', authMiddleware, validateBody(verifyLockBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const user = await prisma.users.findUnique({

      where: { id: req.userId },

      select: { privacy_lock_hash: true },

    });

    if (!user?.privacy_lock_hash) {

      return res.json({ valid: true });

    }

    const password = requireDecryptedPassword(req.body, res);

    if (password === null) return;

    const valid = await bcrypt.compare(password, user.privacy_lock_hash);

    res.json({ valid });

  } catch (err) {

    next(err);

  }

});



export default router;

