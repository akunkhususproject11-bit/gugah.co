import { cookies } from 'next/headers';
import { createHash, randomBytes } from 'node:crypto';
import { deleteRows, getOne, insertRows } from './supabase';
import type { Role } from './types';

export const SESSION_COOKIE = 'gugah_session';
export const PENDING_2FA_COOKIE = 'gugah_pending_2fa';
const SESSION_DAYS = 7;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
};

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await insertRows('sessions', [{ userId, tokenHash: hashToken(token), expiresAt }]);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteRows('sessions', [['token_hash', `eq.${hashToken(token)}`]]);
  store.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await getOne<{
    expiresAt: Date;
    user: { id: string; name: string; email: string; role: Role; isActive: boolean } | null;
  }>('sessions', {
    select: 'expires_at,user:users!sessions_user_id_fkey(id,name,email,role,is_active)',
    conds: [['token_hash', `eq.${hashToken(token)}`]],
  });
  if (!session || !session.user || session.expiresAt.getTime() < Date.now() || !session.user.isActive) return null;
  return session.user;
}
