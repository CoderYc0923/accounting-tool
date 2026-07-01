const PUBLIC_KEY_URL = '/api/auth/public-key';

let cachedPublicKey: CryptoKey | null = null;
let fetchPromise: Promise<void> | null = null;

function importSpkiPublicKey(base64: string): Promise<CryptoKey> {
  const binary = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'spki',
    binary,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function fetchPublicKey(): Promise<void> {
  const res = await fetch(PUBLIC_KEY_URL);
  if (!res.ok) {
    throw new Error('无法获取加密公钥，请稍后重试或联系管理员配置 RSA 密钥');
  }
  const data = (await res.json()) as { publicKey?: string };
  if (!data.publicKey) {
    throw new Error('无法获取加密公钥，请稍后重试或联系管理员配置 RSA 密钥');
  }
  cachedPublicKey = await importSpkiPublicKey(data.publicKey);
}

export function prefetchPublicKey(): void {
  if (cachedPublicKey || fetchPromise) return;
  fetchPromise = fetchPublicKey()
    .catch(() => {
      /* 预取失败在提交时再次尝试 */
    })
    .finally(() => {
      fetchPromise = null;
    });
}

export async function ensurePublicKey(): Promise<void> {
  if (cachedPublicKey) return;
  if (fetchPromise) {
    await fetchPromise;
    if (cachedPublicKey) return;
  }
  await fetchPublicKey();
}

export async function encryptPassword(plain: string): Promise<string> {
  await ensurePublicKey();
  if (!cachedPublicKey) {
    throw new Error('无法获取加密公钥，请稍后重试或联系管理员配置 RSA 密钥');
  }
  const encoded = new TextEncoder().encode(plain);
  const encrypted = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, cachedPublicKey, encoded);
  return arrayBufferToBase64(encrypted);
}

export function clearPublicKeyCache(): void {
  cachedPublicKey = null;
  fetchPromise = null;
}
