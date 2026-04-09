#!/usr/bin/env node
// Keygen script: given nonce and count shown by the app, and your password, generate unlock key
// Usage: node keygen.js --password "YOUR_PASSWORD" --nonce "<hex>" --count 12

const crypto = require('node:crypto');

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function deriveAesKey(passwordHashHex, count) {
  const material = `${passwordHashHex}:${count}`;
  return crypto.scryptSync(material, 'zzy-static-salt', 32);
}

function buildIvFromNonce(nonceHex) {
  const hash = crypto.createHash('sha256').update(Buffer.from(nonceHex, 'utf-8')).digest();
  return hash.subarray(0, 12);
}

function generateUnlockKey(password, count, nonceHex) {
  const passwordHashHex = sha256Hex(password);
  const key = deriveAesKey(passwordHashHex, count);
  const iv = buildIvFromNonce(nonceHex);
  const plaintext = Buffer.from(`UNLOCK|${count}|${nonceHex}`, 'utf-8');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, ciphertext, authTag]).toString('base64');
}

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--password' || a === '-p') out.password = args[++i];
    else if (a === '--nonce' || a === '-n') out.nonce = args[++i];
    else if (a === '--count' || a === '-c') out.count = Number(args[++i]);
  }
  return out;
}

function main() {
  const { password, nonce, count } = parseArgs();
  if (!password || !nonce || !Number.isFinite(count)) {
    console.error('Usage: node keygen.js --password "YOUR_PASSWORD" --nonce "<hex>" --count <number>');
    process.exit(1);
  }
  const key = generateUnlockKey(password, count, nonce);
  console.log(key);
}

main();

