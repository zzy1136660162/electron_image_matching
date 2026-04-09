// Standalone keygen utilities (can be reused in Node script)
import crypto from 'node:crypto';

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function deriveAesKeyHex(passwordHashHex: string, count: number): Buffer {
  const material = `${passwordHashHex}:${count}`;
  return crypto.scryptSync(material, 'zzy-static-salt', 32);
}

function buildIvFromNonce(nonceHex: string): Buffer {
  const hash = crypto.createHash('sha256').update(Buffer.from(nonceHex, 'utf-8')).digest();
  return hash.subarray(0, 12);
}

export function generateUnlockKey(password: string, count: number, nonceHex: string): string {
  const passwordHashHex = sha256Hex(password);
  const key = deriveAesKeyHex(passwordHashHex, count);
  const iv = buildIvFromNonce(nonceHex);
  const plaintext = Buffer.from(`UNLOCK|${count}|${nonceHex}`, 'utf-8');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, ciphertext, authTag]);
  return payload.toString('base64');
}

