/**
 * 密码传输层加解密（RSA-OAEP SHA-256）。
 * 职责：启动时加载私钥；解密前端提交的 encryptedPassword。
 * 存储层仍用 bcrypt（见 auth 路由），本模块不持久化明文或密文。
 */
import type { KeyObject } from 'crypto';
import { createPrivateKey, createPublicKey, generateKeyPairSync, privateDecrypt, constants } from 'crypto';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { logger } from '../utils/logger.js';

const MAX_ENCRYPTED_B64_LENGTH = 512;

let privateKeyPem: string | null = null;
let privateKey: KeyObject | null = null;
let publicKeyBase64: string | null = null;
let cryptoReady = false;

function loadPrivateKeyPem(): string {
  const keyPath = process.env.RSA_PRIVATE_KEY_PATH;
  if (keyPath) {
    return readFileSync(resolve(process.cwd(), keyPath), 'utf8');
  }
  const envKey = process.env.RSA_PRIVATE_KEY;
  if (envKey) {
    return envKey.replace(/\\n/g, '\n');
  }
  throw new Error('RSA private key not configured');
}

/** 应用启动时调用一次；失败时登录/注册将返回 503 */
export function initPasswordCrypto(): void {
  try {
    privateKeyPem = loadPrivateKeyPem();
    privateKey = createPrivateKey(privateKeyPem);
    const publicKey = createPublicKey(privateKey);
    publicKeyBase64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
    cryptoReady = true;
    logger.info('RSA key loaded');
  } catch (err) {
    cryptoReady = false;
    privateKeyPem = null;
    privateKey = null;
    publicKeyBase64 = null;
    const message = err instanceof Error ? err.message : 'unknown error';
    logger.warn({ err: message }, 'RSA private key not configured or invalid');
  }
}

export function isPasswordCryptoReady(): boolean {
  return cryptoReady;
}

/** 供 GET /public-key 返回，前端 importKey 后加密密码 */
export function getPublicKey(): string {
  if (!cryptoReady || !publicKeyBase64) {
    throw new Error('CRYPTO_NOT_READY');
  }
  return publicKeyBase64;
}

/** 将 Base64 密文解密为 UTF-8 明文密码 */
export function decryptPassword(encryptedBase64: string): string {
  if (!cryptoReady || !privateKey) {
    throw new Error('CRYPTO_NOT_READY');
  }
  if (!encryptedBase64 || typeof encryptedBase64 !== 'string') {
    throw new Error('INVALID_CIPHER');
  }
  if (encryptedBase64.length > MAX_ENCRYPTED_B64_LENGTH) {
    throw new Error('INVALID_CIPHER');
  }
  try {
    const buffer = Buffer.from(encryptedBase64, 'base64');
    const decrypted = privateDecrypt(
      {
        key: privateKey,
        padding: constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      buffer
    );
    return decrypted.toString('utf8');
  } catch {
    throw new Error('DECRYPT_FAILED');
  }
}

/** 从请求体解析密码：拒绝明文 password，仅接受 encryptedPassword */
export function resolvePasswordFromBody(body: {
  password?: string;
  encryptedPassword?: string;
}): string {
  if (body.password !== undefined && body.password !== '') {
    throw new Error('PLAIN_PASSWORD_REJECTED');
  }
  if (!body.encryptedPassword) {
    throw new Error('MISSING_ENCRYPTED_PASSWORD');
  }
  return decryptPassword(body.encryptedPassword);
}

/** 开发脚本 generateRsaKeys 使用 */
export function generateRsaKeyPair(): { privateKey: string; publicKey: string } {
  const { publicKey, privateKey: generatedPrivateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { privateKey: generatedPrivateKey, publicKey };
}
