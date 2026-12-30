import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getOne } from '@/lib/supabase';
import type { User } from '@/lib/types';
import { createSession } from '@/lib/auth';
import { clientIp, logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const OAUTH_STATE_COOKIE = 'gugah_oauth_state';

/** GET /api/admin/auth/google/callback — tukar kode Google menjadi sesi kontributor. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const ip = clientIp(req);
  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/admin/masuk?error=${code}`, origin));
    res.cookies.set(OAUTH_STATE_COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  };

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const store = await cookies();
  const saved = store.get(OAUTH_STATE_COOKIE)?.value;
  if (!code || !state || !saved || state !== saved) return fail('google-state');

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return fail('google-config');

  let email = '';
  let emailVerified = false;
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/admin/auth/google/callback`,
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
    const info = (await infoRes.json()) as { email?: unknown; email_verified?: unknown };
    email = typeof info.email === 'string' ? info.email.trim().toLowerCase() : '';
    emailVerified = info.email_verified === true;
  } catch {
    return fail('google-token');
  }

  if (!email || !emailVerified) return fail('google-email');

  const user = await getOne<User>('users', { conds: [['email', `eq.${email}`]] });
  if (!user || !user.isActive) {
    await logAudit({ action: 'login_google_gagal', entity: 'user', entityId: user?.id ?? email, ip });
    return fail('google-akun');
  }
  if (user.role !== 'kontributor') {
    await logAudit({ userId: user.id, action: 'login_google_gagal', entity: 'user', entityId: user.id, ip });
    return fail('google-peran');
  }

  await createSession(user.id);
  await logAudit({ userId: user.id, action: 'login_google', entity: 'user', entityId: user.id, ip });
  const res = NextResponse.redirect(new URL('/admin', origin));
  res.cookies.set(OAUTH_STATE_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
