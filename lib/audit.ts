import { prisma } from './prisma';
import { NextResponse } from 'next/server';
import { getCurrentUser, type SessionUser } from './auth';
import type { Role } from '@prisma/client';

export async function logAudit(opts: {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  ip?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: opts.userId ?? null,
        action: opts.action,
        entity: opts.entity,
        entityId: opts.entityId ?? null,
        ip: opts.ip ?? null,
      },
    });
  } catch (e) {
    console.error('Gagal menulis audit log:', e);
  }
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (req.headers.get('x-real-ip') ?? '').slice(0, 64);
}

type GuardFail = { user: null; res: NextResponse };
type GuardOk = { user: SessionUser; res: null };

/**
 * Cek login + peran untuk API admin. Untuk request yang mengubah data,
 * Origin (bila ada) harus sama dengan Host untuk mencegah CSRF lintas situs.
 */
export async function guard(req: Request, roles?: Role[]): Promise<GuardOk | GuardFail> {
  const user = await getCurrentUser();
  if (!user) {
    return { user: null, res: NextResponse.json({ error: 'Harus login.' }, { status: 401 }) };
  }
  if (roles && !roles.includes(user.role)) {
    return { user: null, res: NextResponse.json({ error: 'Akses ditolak untuk peran Anda.' }, { status: 403 }) };
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');
    if (origin && host) {
      try {
        if (new URL(origin).host !== host) {
          return { user: null, res: NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 }) };
        }
      } catch {
        return { user: null, res: NextResponse.json({ error: 'Asal permintaan tidak valid.' }, { status: 403 }) };
      }
    }
  }
  return { user, res: null };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    const data = await req.json();
    if (!data || typeof data !== 'object') return null;
    return data as T;
  } catch {
    return null;
  }
}
