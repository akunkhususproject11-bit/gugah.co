import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getOne, insertRows } from '@/lib/supabase';
import type { User } from '@/lib/types';
import { createSession } from '@/lib/auth';
import { clientIp, logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'gugah_reader_oauth_state';
const NEXT_COOKIE = 'gugah_reader_oauth_next';

/** GET /api/auth/google/callback — login Google pembaca; akun baru otomatis jadi kontributor. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const ip = clientIp(req);
  const store = await cookies();
  const nextRaw = store.get(NEXT_COOKIE)?.value || '/';
  const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/';

  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/?error=${code}`, origin));
    res.cookies.set(STATE_COOKIE, '', { path: '/', maxAge: 0 });
    res.cookies.set(NEXT_COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  };

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const saved = store.get(STATE_COOKIE)?.value;
  if (!code || !state || !saved || state !== saved) return fail('google-state');

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return fail('google-config');

  let email = '';
  let name = '';
  let emailVerified = false;
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) return fail('google-token');
    const token = (await tokenRes.json()) as { access_token?: unknown };
    if (typeof token.access_token !== 'string') return fail('google-token');

    const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!infoRes.ok) return fail('google-token');
    const info = (await infoRes.json()) as { email?: unknown; email_verified?: unknown; name?: unknown };
    email = typeof info.email === 'string' ? info.email.trim().toLowerCase() : '';
    name = typeof info.name === 'string' ? info.name.trim().slice(0, 100) : '';
    emailVerified = info.email_verified === true;
  } catch {
    return fail('google-token');
  }

  if (!email || !emailVerified) return fail('google-email');

  let user = await getOne<User>('users', { conds: [['email', `eq.${email}`]] });
  if (!user) {
    // Pembaca baru otomatis menjadi kontributor.
    const nama = name || email.split('@')[0];
    const [created] = await insertRows<User>('users', [
      {
        name: nama,
        email,
        passwordHash: await bcrypt.hash(randomBytes(24).toString('hex'), 10),
        role: 'kontributor',
        isActive: true,
      },
    ]);
    user = created;
    await logAudit({ userId: user.id, action: 'reader_register_google', entity: 'user', entityId: user.id, ip });
  }
  if (!user || !user.isActive) return fail('google-akun');

  await createSession(user.id);
  await logAudit({ userId: user.id, action: 'reader_login_google', entity: 'user', entityId: user.id, ip });

  const res = NextResponse.redirect(`${origin}${next}`);
  res.cookies.set(STATE_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(NEXT_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
