import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { dbConfigured, getOne, updateRows } from '@/lib/supabase';
import type { User } from '@/lib/types';
import { createSession, PENDING_2FA_COOKIE } from '@/lib/auth';
import { clientIp, logAudit, readJson } from '@/lib/audit';
import { encryptSecret, signValue } from '@/lib/crypto';
import { generateTotpSecret, otpauthUrl } from '@/lib/totp';
import { validatePassword, looksLikeSqlInjection, isValidEmail } from '@/lib/security';

const PERLU_2FA = new Set(['master_admin', 'editor', 'penulis']);
const PENDING_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const LOCK_MINUTES = 15;

const attempts = new Map<string, { count: number; reset: number }>();
const DUMMY_HASH = bcrypt.hashSync('dummy-password-not-used-for-timing', 10);

function tooMany(key: string): boolean {
  const row = attempts.get(key);
  if (!row) return false;
  if (row.reset < Date.now()) {
    attempts.delete(key);
    return false;
  }
  return row.count >= MAX_ATTEMPTS;
}

function catatGagal(key: string) {
  const row = attempts.get(key);
  if (!row || row.reset < Date.now()) attempts.set(key, { count: 1, reset: Date.now() + WINDOW_MS });
  else row.count++;
}

/** POST /api/admin/auth/login { email, password } */
export async function POST(req: Request) {
  try {
    return await handlePost(req);
  } catch (e) {
    console.error('Login admin gagal:', e);
    return NextResponse.json({ error: 'Terjadi kesalahan server. Coba lagi atau hubungi admin.' }, { status: 500 });
  }
}

async function handlePost(req: Request) {
  const ip = clientIp(req);
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: 'Asal permintaan tidak valid.' }, { status: 403 });
    }
  }

  if (!dbConfigured()) {
    console.error('Login admin gagal: env Supabase belum diatur.');
    return NextResponse.json({ error: 'Server belum dikonfigurasi (database). Hubungi admin.' }, { status: 503 });
  }
  if (!/^[0-9a-fA-F]{64}$/.test(process.env.APP_SECRET ?? '')) {
    console.error('Login admin gagal: APP_SECRET belum diatur (harus 64 karakter hex).');
    return NextResponse.json({ error: 'Server belum dikonfigurasi (APP_SECRET). Hubungi admin.' }, { status: 503 });
  }

  const body = await readJson<{ email?: unknown; password?: unknown }>(req);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !password) {
    return NextResponse.json({ error: 'Email dan kata sandi wajib diisi.' }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Format email tidak valid.' }, { status: 400 });
  }
  if (looksLikeSqlInjection(email)) {
    await logAudit({ action: 'login_suspicious', entity: 'user', entityId: email, ip });
    return NextResponse.json({ error: 'Input tidak valid.' }, { status: 400 });
  }
  if (password.length > 128 || /[\u0000]/.test(password)) {
    return NextResponse.json({ error: 'Input tidak valid.' }, { status: 400 });
  }

  const key = `${ip}|${email}`;
  if (tooMany(key)) {
    return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.' }, { status: 429 });
  }

  const user = await getOne<User>('users', { conds: [['email', `eq.${email}`]] });

  // Akun terkunci?
  if (user && user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    catatGagal(key);
    await logAudit({ userId: user.id, action: 'login_terkunci', entity: 'user', entityId: user.id, ip });
    return NextResponse.json({ error: 'Akun terkunci sementara. Coba lagi nanti.' }, { status: 423 });
  }

  const hashToCompare = user && user.isActive ? user.passwordHash : DUMMY_HASH;
  const cocok = await bcrypt.compare(password, hashToCompare).catch(() => false);
  const valid = Boolean(user && user.isActive && cocok);

  if (!valid) {
    catatGagal(key);
    if (user) {
      const next = (user.failedLoginCount ?? 0) + 1;
      const lock = next >= 5 ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null;
      await updateRows('users', [['id', `eq.${user.id}`]], { failedLoginCount: next, lockedUntil: lock });
      if (lock) {
        await logAudit({ userId: user.id, action: 'login_lockout', entity: 'user', entityId: user.id, ip });
      }
    }
    await logAudit({ action: 'login_gagal', entity: 'user', entityId: user?.id ?? email, ip });
    return NextResponse.json({ error: 'Email atau kata sandi salah.' }, { status: 401 });
  }

  // Reset penghitung gagal.
  await updateRows('users', [['id', `eq.${user!.id}`]], {
    failedLoginCount: 0,
    lockedUntil: null,
    lastLoginAt: new Date(),
  });
  attempts.delete(key);

  if (!PERLU_2FA.has(user!.role)) {
    await createSession(user!.id);
    await logAudit({ userId: user!.id, action: 'login', entity: 'user', entityId: user!.id, ip });
    return NextResponse.json({ ok: true, redirect: '/admin' });
  }

  // 2FA wajib.
  let secretPlain = '';
  let setup = false;
  if (!user!.totpSecret) {
    secretPlain = generateTotpSecret();
    await updateRows('users', [['id', `eq.${user!.id}`]], { totpSecret: encryptSecret(secretPlain) });
    setup = true;
  }

  const pending = signValue(`${user!.id}:${Date.now() + PENDING_MS}`);
  const res = NextResponse.json({ need2fa: true, setup });
  res.cookies.set(PENDING_2FA_COOKIE, pending, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: PENDING_MS / 1000,
  });

  if (setup) {
    const otpauth = otpauthUrl(user!.email, secretPlain);
    const qr = await QRCode.toDataURL(otpauth, { margin: 1, width: 220 });
    return NextResponse.json({ need2fa: true, setup: true, qr, secret: secretPlain, otpauth }, { headers: res.headers });
  }
  return res;
}