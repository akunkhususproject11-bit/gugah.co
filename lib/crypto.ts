import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

function kunci(): Buffer {
  const hex = process.env.APP_SECRET ?? '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('APP_SECRET harus 64 karakter hex (32 byte). Lihat .env.example.');
  }
  return Buffer.from(hex, 'hex');
}

/** Enkripsi AES-256-GCM. Hasil: iv:tag:ciphertext (hex). */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', kunci(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function decryptSecret(enc: string): string {
  const [ivHex, tagHex, dataHex] = enc.split(':');
  const decipher = createDecipheriv('aes-256-gcm', kunci(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
}

/** Tanda tangan HMAC-SHA256 untuk token sementara (mis. sesi pending 2FA). */
export function signValue(value: string): string {
  const sig = createHmac('sha256', kunci()).update(value).digest('hex');
  return `${value}.${sig}`;
}

export function verifySigned(signed: string): string | null {
  const idx = signed.lastIndexOf('.');
  if (idx <= 0) return null;
  const value = signed.slice(0, idx);
  const sig = Buffer.from(signed.slice(idx + 1), 'hex');
  const expect = createHmac('sha256', kunci()).update(value).digest();
  if (sig.length !== expect.length || !timingSafeEqual(sig, expect)) return null;
  return value;
}
