import crypto from 'node:crypto';

/**
 * Menghasilkan kunci perangkat acak baru yang aman (tidak disimpan plaintext di DB).
 */
export function generateDeviceKey(): string {
  return `gs_${crypto.randomBytes(24).toString('base64url')}`;
}

/**
 * Meng-hash kunci perangkat menggunakan scrypt dengan salt acak unik per perangkat.
 * Format tersimpan: "<saltHex>:<hashHex>"
 */
export function hashDeviceKey(plainKey: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainKey, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Memverifikasi kunci perangkat secara tahan terhadap timing attack.
 */
export function verifyDeviceKey(plainKey: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(plainKey, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}
