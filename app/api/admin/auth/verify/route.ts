import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getOne, updateRows } from '@/lib/supabase';
import type { User } from '@/lib/types';
import { createSession, PENDING_2FA_COOKIE } from '@/lib/auth';
import { clientIp, logAudit, readJson } from '@/lib/audit';
import { decryptSecret, verifySigned } from '@/lib/crypto';
import { verifyTotp } from '@/lib/totp';

const PERLU_2FA = new Set(['master_admin', 'editor', 'penulis']);

const gagalMap = new Map<string, { count: number; reset: number }>();
const MAX_GAGAL = 5;
const WINDOW_MS = 5 * 60 * 1000;

export async function POST(req: Request) {
  try {
    return await handlePost(req);
  } catch (e) {
    console.error('Verifikasi 2FA gagal:', e);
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

  const store = await cookies();
  const pending = store.get(PENDING_2FA_COOKIE)?.value;
  const value = pending ? verifySigned(pending) : null;
  if (!value) {
    return NextResponse.json({ error: 'Sesi login berakhir. Silakan login ulang.' }, { status: 401 });
  }
  const [userId, expStr] = value.split(':');
  const exp = Number(expStr);
  if (!userId || !Number.isFinite(exp) || exp < Date.now()) {
    const res = NextResponse.json({ error: 'Sesi login berakhir. Silakan login ulang.' }, { status: 401 });
    res.cookies.set(PENDING_2FA_COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  }

  const body = await readJson<{ code?: unknown }>(req);
  const code = typeof body?.code === 'string' ? body.code.replace(/\s+/g, '') : '';
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Masukkan 6 digit kode dari aplikasi authenticator.' }, { status: 400 });
  }

  const row = gagalMap.get(userId);
  if (row && row.reset > Date.now() && row.count >= MAX_GAGAL) {
    return NextResponse.json({ error: 'Terlalu banyak kode salah. Coba lagi beberapa menit.' }, { status: 429 });
  }

  const user = await getOne<User>('users', { conds: [['id', `eq.${userId}`]] });
  if (!user || !user.isActive || !PERLU_2FA.has(user.role) || !user.totpSecret) {
    return NextResponse.json({ error: 'Akun tidak valid.' }, { status: 401 });
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return NextResponse.json({ error: 'Akun terkunci sementara.' }, { status: 423 });
  }

  let ok = false;
  try {
    ok = verifyTotp(decryptSecret(user.totpSecret), code);
  } catch {
    ok = false;
  }
  if (!ok) {
    if (!row || row.reset < Date.now()) gagalMap.set(userId, { count: 1, reset: Date.now() + WINDOW_MS });
    else row.count++;
    await updateRows('users', [['id', `eq.${user.id}`]], { failedLoginCount: user.failedLoginCount + 1 });
    await logAudit({ userId: user.id, action: 'login_2fa_gagal', entity: 'user', entityId: user.id, ip });
    return NextResponse.json({ error: 'Kode 2FA salah atau kedaluwarsa.' }, { status: 401 });
  }

  gagalMap.delete(userId);
  await updateRows('users', [['id', `eq.${user.id}`]], {
    failedLoginCount: 0,
    lockedUntil: null,
    lastLoginAt: new Date(),
  });
  await createSession(user.id);
  await logAudit({ userId: user.id, action: 'login', entity: 'user', entityId: user.id, ip });
  const res = NextResponse.json({ ok: true, redirect: '/admin' });
  res.cookies.set(PENDING_2FA_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}