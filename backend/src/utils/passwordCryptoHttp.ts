import { Response } from 'express';
import { resolvePasswordFromBody } from '../services/passwordCryptoService.js';

export function requireDecryptedPassword(
  body: { password?: string; encryptedPassword?: string },
  res: Response
): string | null {
  try {
    return resolvePasswordFromBody(body);
  } catch (err) {
    if (!(err instanceof Error)) {
      throw err;
    }
    switch (err.message) {
      case 'PLAIN_PASSWORD_REJECTED':
        res.status(400).json({ message: '请使用 encryptedPassword 提交密码，不支持明文' });
        return null;
      case 'MISSING_ENCRYPTED_PASSWORD':
        res.status(400).json({ message: 'encryptedPassword 不能为空' });
        return null;
      case 'INVALID_CIPHER':
      case 'DECRYPT_FAILED':
        res.status(400).json({ message: '密码格式无效' });
        return null;
      case 'CRYPTO_NOT_READY':
        res.status(503).json({ message: '密码加密服务未就绪，请配置 RSA 私钥' });
        return null;
      default:
        throw err;
    }
  }
}
