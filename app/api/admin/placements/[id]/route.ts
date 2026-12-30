import { NextResponse } from 'next/server';
import { deleteRows, getOne, updateRows } from '@/lib/supabase';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';

type Ctx = { params: Promise<{ id: string }> };
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

function parseOpsional(v: unknown): Date | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  if (typeof v !== 'string') return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d;
}

/** PATCH /api/admin/placements/[id] { position, articleId, startsAt, endsAt } */
export async function PATCH(req: Request, { params }: Ctx) {
  const g = await guard(req, ['master_admin', 'editor']);
  if (g.res) return g.res;
  const { id } = await params;
  const row = await getOne<{ id: string }>('placements', { conds: [['id', `eq.${id}`]] });
  if (!row) return err('Penempatan tidak ditemukan.', 404);
  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return err('Data tidak valid.');

  const data: Record<string, unknown> = {};
  if (typeof body.position === 'number' && Number.isFinite(body.position) && body.position >= 0) {
    data.position = Math.floor(body.position);
  }
  if ('startsAt' in body) {
    const v = parseOpsional(body.startsAt);
    if (v !== undefined) data.startsAt = v;
  }
  if ('endsAt' in body) {
    const v = parseOpsional(body.endsAt);
    if (v !== undefined) data.endsAt = v;
  }
  const [updated] = await updateRows('placements', [['id', `eq.${id}`]], data);
  await logAudit({ userId: g.user.id, action: 'placement_update', entity: 'placement', entityId: id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, placement: updated });
}

/** DELETE /api/admin/placements/[id] */
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await guard(req, ['master_admin', 'editor']);
  if (g.res) return g.res;
  const { id } = await params;
  const row = await getOne<{ id: string }>('placements', { select: 'id', conds: [['id', `eq.${id}`]] });
  if (!row) return err('Penempatan tidak ditemukan.', 404);
  await deleteRows('placements', [['id', `eq.${id}`]]);
  await logAudit({ userId: g.user.id, action: 'placement_delete', entity: 'placement', entityId: id, ip: clientIp(req) });
  return NextResponse.json({ ok: true });
}
