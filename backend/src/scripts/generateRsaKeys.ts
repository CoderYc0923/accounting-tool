import { writeFileSync } from 'fs';
import { join } from 'path';
import { generateRsaKeyPair } from '../services/passwordCryptoService.js';

const backendDir = process.cwd();
const privatePath = join(backendDir, 'rsa-private.pem');
const publicPath = join(backendDir, 'rsa-public.pem');

const { privateKey, publicKey } = generateRsaKeyPair();

writeFileSync(privatePath, privateKey, { mode: 0o600 });
writeFileSync(publicPath, publicKey);

console.log('RSA 密钥对已生成:');
console.log(`  私钥: ${privatePath}`);
console.log(`  公钥: ${publicPath}`);
console.log('');
console.log('请在 backend/.env 中添加:');
console.log('RSA_PRIVATE_KEY_PATH=./rsa-private.pem');
