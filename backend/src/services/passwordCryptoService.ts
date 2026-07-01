import { createPrivateKey, createPublicKey, generateKeyPairSync, privateDecrypt, constants } from 'crypto';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { logger } from '../utils/logger.js';

const MAX_ENCRYPTED_B64_LENGTH = 512;

let privateKeyPem: string | null = null;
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

export function initPasswordCrypto(): void {
  try {
    privateKeyPem = loadPrivateKeyPem();
    const privateKey = createPrivateKey(privateKeyPem);
    const publicKey = createPublicKey(privateKey);
    publicKeyBase64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
    cryptoReady = true;
    logger.info('RSA 密钥已加载');
  } catch (err) {
    cryptoReady = false;
    privateKeyPem = null;
    publicKeyBase64 = null;
    const message = err instanceof Error ? err.message : 'unknown error';
    logger.warn({ err: message }, 'RSA 私钥未配置或无效');
  }
}

export function isPasswordCryptoReady(): boolean {
  return cryptoReady;
}

export function getPublicKey(): string {
  if (!cryptoReady || !publicKeyBase64) {
    throw new Error('CRYPTO_NOT_READY');
  }
  return publicKeyBase64;
}

export function decryptPassword(encryptedBase64: string): string {
  if (!cryptoReady || !privateKeyPem) {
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
        key: privateKeyPem,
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

export function generateRsaKeyPair(): { privateKey: string; publicKey: string } {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { privateKey, publicKey };
}
