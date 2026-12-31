import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';

export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'gugah_reader_oauth_state';
const NEXT_COOKIE = 'gugah_reader_oauth_next';

/** GET /api/auth/google?next=/berita/slug — mulai login Google untuk pembaca/komentator. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL('/?error=google-config', origin));
  }

  const nextRaw = new URL(req.url).searchParams.get('next') || '/';
  // Hanya izinkan path internal.
  const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw.slice(0, 300) : '/';

  const state = randomBytes(24).toString('hex');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('prompt', 'select_account');

  const res = NextResponse.redirect(url);
  const secure = process.env.NODE_ENV === 'production';
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 600 });
  res.cookies.set(NEXT_COOKIE, next, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 600 });
  return res;
}
