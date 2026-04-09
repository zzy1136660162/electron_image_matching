import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import crypto from 'node:crypto';

export type LicenseStatus = {
  unlockCount: number;
  remainingOperations: number;
  challenge: { nonce: string; count: number } | null;
  locked: boolean;
};

type Persisted = {
  unlockCount: number;
  remainingOperations: number;
  lastChallenge?: { nonce: string; count: number; issuedAt: string } | null;
};

const OPERATIONS_PER_UNLOCK = 500;

// IMPORTANT: set your own password hash here. This is SHA-256(password) in hex.
// Example password: 'ZZY-2025' → hash generated via: crypto.createHash('sha256').update(password).digest('hex')
const MASTER_PASSWORD_HASH_HEX = '2b52a8b7c5366d2a2f064620b6b93b9cc1e1872003d68c9976826b2c358b7c2b';

function getStorageFilePath(): string {
  const dir = app.getPath('userData');
  return path.join(dir, 'license.json');
}

function readPersisted(): Persisted {
  const file = getStorageFilePath();
  try {
    const raw = fs.readFileSync(file, 'utf-8');
    const data = JSON.parse(raw) as Persisted;
    if (!Number.isFinite(data.unlockCount)) data.unlockCount = 0;
    if (!Number.isFinite(data.remainingOperations)) data.remainingOperations = 0;
    return data;
  } catch (_) {
    return { unlockCount: 0, remainingOperations: 0, lastChallenge: null };
  }
}

function writePersisted(data: Persisted): void {
  const file = getStorageFilePath();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  } catch (_) {
    /* ignore */
  }
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

export function getStatus(): LicenseStatus {
  const data = readPersisted();
  const locked = (data.remainingOperations ?? 0) <= 0;
  const challenge = data.lastChallenge ? { nonce: data.lastChallenge.nonce, count: data.lastChallenge.count } : null;
  return {
    unlockCount: data.unlockCount ?? 0,
    remainingOperations: data.remainingOperations ?? 0,
    challenge,
    locked,
  };
}

export function requestChallenge(): LicenseStatus {
  const data = readPersisted();
  const nonce = crypto.randomBytes(16).toString('hex');
  const count = Number.isFinite(data.unlockCount) ? data.unlockCount : 0;
  data.lastChallenge = { nonce, count, issuedAt: new Date().toISOString() };
  writePersisted(data);
  return getStatus();
}

function deriveAesKeyHex(passwordHashHex: string, count: number): Buffer {
  // Derive a 32-byte key using scrypt on (passwordHashHex + ':' + count)
  const material = `${passwordHashHex}:${count}`;
  return crypto.scryptSync(material, 'zzy-static-salt', 32);
}

function buildIvFromNonce(nonceHex: string): Buffer {
  const hash = crypto.createHash('sha256').update(Buffer.from(nonceHex, 'utf-8')).digest();
  return hash.subarray(0, 12); // 12 bytes for GCM IV
}

function encodeUnlockToken(iv: Buffer, ciphertext: Buffer, authTag: Buffer): string {
  const payload = Buffer.concat([iv, ciphertext, authTag]);
  return payload.toString('base64');
}

function decodeUnlockToken(token: string): { iv: Buffer; ciphertext: Buffer; authTag: Buffer } | null {
  try {
    const buf = Buffer.from(token, 'base64');
    if (buf.length <= 12 + 16) return null;
    const iv = buf.subarray(0, 12);
    const authTag = buf.subarray(buf.length - 16);
    const ciphertext = buf.subarray(12, buf.length - 16);
    return { iv, ciphertext, authTag };
  } catch {
    return null;
  }
}

export function generateExpectedUnlockKey(passwordHashHex: string, count: number, nonceHex: string): string {
  const key = deriveAesKeyHex(passwordHashHex, count);
  const iv = buildIvFromNonce(nonceHex);
  const plaintext = Buffer.from(`UNLOCK|${count}|${nonceHex}`, 'utf-8');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return encodeUnlockToken(iv, ciphertext, authTag);
}

export function verifyWithPassword(password: string): boolean {
  const status = getStatus();
  if (!status.challenge) return false;
  const enteredHash = crypto.createHash('sha256').update(password).digest('hex');
  if (enteredHash !== MASTER_PASSWORD_HASH_HEX) return false;
  const expected = generateExpectedUnlockKey(MASTER_PASSWORD_HASH_HEX, status.challenge.count, status.challenge.nonce);
  return unlockWithKey(expected);
}

export function unlockWithKey(unlockKey: string): boolean {
  const data = readPersisted();
  if (!data.lastChallenge) return false;
  const { nonce, count } = data.lastChallenge;

  const expected = generateExpectedUnlockKey(MASTER_PASSWORD_HASH_HEX, count, nonce);
  if (unlockKey !== expected) return false;

  data.remainingOperations = OPERATIONS_PER_UNLOCK;
  data.unlockCount = (data.unlockCount ?? 0) + 1;
  data.lastChallenge = null;
  writePersisted(data);
  return true;
}

export function ensureAndConsumeOperations(amount: number): void {
  const data = readPersisted();
  const remain = data.remainingOperations ?? 0;
  if (remain < amount) {
    throw new Error('操作次数不足，请重新解锁');
  }
  data.remainingOperations = remain - amount;
  writePersisted(data);
}

