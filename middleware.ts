import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SESSION_COOKIE = 'gugah_session';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/masuk';
  const isAuthApi = pathname.startsWith('/api/admin/auth/');
  const isAdminApi = pathname.startsWith('/api/admin/') && !isAuthApi;

  const hasSession = Boolean(req.cookies.get(SESSION_COOKIE)?.value);

  if (isAdminPage && !hasSession) {
    return NextResponse.redirect(new URL('/admin/masuk', req.url));
  }
  if (isAdminApi && !hasSession) {
    return NextResponse.json({ error: 'Harus login.' }, { status: 401 });
  }

  const res = NextResponse.next();
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  return res;
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};