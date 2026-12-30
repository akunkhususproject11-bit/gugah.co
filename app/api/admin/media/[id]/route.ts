import { NextResponse } from 'next/server';
import path from 'node:path';
import { unlink } from 'node:fs/promises';
import { deleteRows, getOne, updateRows } from '@/lib/supabase';
import type { Media } from '@/lib/types';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { isEditor } from '@/lib/rbac';
import { hasForbiddenContent, cleanText } from '@/lib/security';
import { removeObject, storageConfigured } from '@/lib/storage';

type Ctx = { params: Promise<{ id: string }> };
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const MEDIA_ROOT = path.join(process.cwd(), 'storage', 'media');

/** PATCH /api/admin/media/[id] { alt, credit } */
export async function PATCH(req: Request, { params }: Ctx) {
  const g = await guard(req);
  if (g.res) return g.res;
  const { id } = await params;
  const media = await getOne<Media>('media', { conds: [['id', `eq.${id}`]] });
  if (!media) return err('Media tidak ditemukan.', 404);
  if (media.uploadedBy !== g.user.id && !isEditor(g.user.role)) {
    return err('Anda tidak boleh mengubah media milik orang lain.', 403);
  }
  const body = await readJson<{ alt?: unknown; credit?: unknown }>(req);
  if (!body) return err('Data tidak valid.');
  const data: { alt?: string; credit?: string } = {};
  if (typeof body.alt === 'string') {
    const a = cleanText(body.alt, 200);
    if (hasForbiddenContent(a)) return err('Alt mengandung tautan yang tidak diizinkan.', 400);
    data.alt = a;
  }
  if (typeof body.credit === 'string') {
    const c = cleanText(body.credit, 200);
    if (hasForbiddenContent(c)) return err('Kredit mengandung tautan yang tidak diizinkan.', 400);
    data.credit = c;
  }
  const [updated] = await updateRows<Media>('media', [['id', `eq.${id}`]], data);
  await logAudit({ userId: g.user.id, action: 'media_update', entity: 'media', entityId: id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, media: updated });
}

/** DELETE /api/admin/media/[id] — hapus permanen (hanya Master Admin). */
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const { id } = await params;
  const media = await getOne<Media>('media', { conds: [['id', `eq.${id}`]] });
  if (!media) return err('Media tidak ditemukan.', 404);
  await deleteRows('media', [['id', `eq.${id}`]]);
  // Hapus file asli + varian crop 16:9 & 9:16 (abaikan bila tidak ada).
  const rel = media.key.replace(/\.jpg$/, '');
  const keys = [`${rel}.jpg`, `${rel}-16x9.jpg`, `${rel}-9x16.jpg`];
  if (storageConfigured()) {
    for (const k of keys) await removeObject(k);
  }
  for (const k of keys) {
    const f = path.join(MEDIA_ROOT, k);
    if (f.startsWith(MEDIA_ROOT + path.sep)) {
      await unlink(f).catch(() => {});
    }
  }
  await logAudit({ userId: g.user.id, action: 'media_delete', entity: 'media', entityId: id, ip: clientIp(req) });
  return NextResponse.json({ ok: true });
}
