import { NextResponse } from 'next/server';
import { destroySession, getCurrentUser } from '@/lib/auth';
import { clientIp, logAudit } from '@/lib/audit';

/** POST /api/admin/auth/logout */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  await destroySession();
  if (user) {
    await logAudit({ userId: user.id, action: 'logout', entity: 'user', entityId: user.id, ip: clientIp(req) });
  }
  return NextResponse.json({ ok: true });
}
