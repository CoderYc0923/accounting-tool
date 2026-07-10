/**
 * BYOK API Key 加解密 — AES-256-GCM
 * 职责：用户 DeepSeek Key 入库前加密、调用模型前解密
 * 调用方：routes/ai credentials、modelFactory
 * 环境变量：AI_KEY_ENCRYPTION_SECRET（生产环境 ≥ 32 字符）
 */
import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

/** 从环境变量派生 32 字节密钥 */
function getEncryptionKey(): Buffer {
  const secret = process.env.AI_KEY_ENCRYPTION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('生产环境必须配置 AI_KEY_ENCRYPTION_SECRET');
    }
    // 开发环境固定派生，禁止用于生产
    return crypto.scryptSync('dev-ai-key-encryption-not-for-production', 'salt', 32);
  }
  return crypto.scryptSync(secret, 'accounting-tool-ai-key', 32);
}

/** 加密明文 API Key，返回 base64(iv + authTag + ciphertext) */
export function encryptApiKey(plainText: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

/** 解密 encryptApiKey 产出的密文 */
export function decryptApiKey(cipherText: string): string {
  const key = getEncryptionKey();
  const data = Buffer.from(cipherText, 'base64');
  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = data.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

/** 生成 Key 掩码提示（末 4 位） */
export function maskApiKey(plainText: string): string {
  if (plainText.length <= 4) return '****';
  return `****${plainText.slice(-4)}`;
}
