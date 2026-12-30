import { NextResponse } from 'next/server';
import type { PlacementType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { isSafeId } from '@/lib/security';

const TYPES: PlacementType[] = ['headline', 'breaking', 'recommendation', 'story'];
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

function parseOpsional(v: unknown): Date | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  if (typeof v !== 'string') return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d;
}

/** GET /api/admin/placements?type= — daftar penempatan (Master Admin & Editor). */
export async function GET(req: Request) {
  const g = await guard(req, ['master_admin', 'editor']);
  if (g.res) return g.res;
  const url = new URL(req.url);
  const type = url.searchParams.get('type') ?? '';
  const where: Prisma.PlacementWhereInput = TYPES.includes(type as PlacementType) ? { type: type as PlacementType } : {};
  const items = await prisma.placement.findMany({
    where,
    orderBy: [{ type: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }],
    include: {
      article: { select: { id: true, title: true, slug: true, status: true, publishedAt: true } },
      category: { select: { id: true, name: true } },
    },
  });
  return NextResponse.json({ items });
}

/** POST /api/admin/placements — tambah penempatan. */
export async function POST(req: Request) {
  const g = await guard(req, ['master_admin', 'editor']);
  if (g.res) return g.res;
  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return err('Data tidak valid.');

  const type = body.type as PlacementType;
  if (!TYPES.includes(type)) return err('Jenis penempatan tidak valid.');

  const articleId = typeof body.articleId === 'string' && body.articleId ? body.articleId : null;
  let categoryId = typeof body.categoryId === 'string' && body.categoryId ? body.categoryId : null;
  if (articleId && !isSafeId(articleId)) return err('Artikel tidak valid.');
  if (categoryId && !isSafeId(categoryId)) return err('Kategori tidak valid.');
  let leadId: string | null = null;

  if (type === 'story') {
    if (categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
      if (!cat) return err('Kategori tidak ditemukan.');
      if (articleId) {
        const a = await prisma.article.findUnique({ where: { id: articleId }, select: { id: true, categoryId: true } });
        if (!a || a.categoryId !== categoryId) return err('Artikel utama harus dari kategori yang dipilih.');
        leadId = articleId;
      }
    } else {
      // Sorotan Rekomendasi (categoryId null) hanya boleh satu.
      const ada = await prisma.placement.findFirst({ where: { type: 'story', categoryId: null }, select: { id: true } });
      if (ada) return err('Sorotan Rekomendasi untuk story sudah ada.');
      categoryId = null;
      if (articleId) return err('Sorotan Rekomendasi memakai daftar Rekomendasi, bukan artikel.');
    }
  } else {
    if (!articleId) return err('Pilih artikel terlebih dahulu.');
    const artikel = await prisma.article.findUnique({ where: { id: articleId }, select: { id: true, status: true } });
    if (!artikel) return err('Artikel tidak ditemukan.');
    if (!['published', 'scheduled'].includes(artikel.status)) {
      return err('Hanya artikel yang sudah terbit atau terjadwal yang dapat ditempatkan.');
    }
    if (type === 'headline') {
      const jumlah = await prisma.placement.count({ where: { type: 'headline' } });
      if (jumlah >= 4) return err('Headline maksimal 4 slide. Hapus salah satu terlebih dahulu.');
      const ada = await prisma.placement.findFirst({ where: { type: 'headline', articleId }, select: { id: true } });
      if (ada) return err('Artikel tersebut sudah ada di headline.');
    }
  }

  const startsAt = parseOpsional(body.startsAt);
  const endsAt = parseOpsional(body.endsAt);
  if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) {
    return err('Waktu berakhir harus setelah waktu mulai.');
  }

  let position = Number(body.position);
  if (!Number.isFinite(position) || position < 0) {
    const last = await prisma.placement.findFirst({ where: { type }, orderBy: { position: 'desc' }, select: { position: true } });
    position = (last?.position ?? -1) + 1;
  }

  const created = await prisma.placement.create({
    data: {
      type,
      articleId: type === 'story' ? leadId : articleId,
      categoryId: type === 'story' ? categoryId : null,
      position: Math.floor(position),
      startsAt: startsAt ?? null,
      endsAt: endsAt ?? null,
    },
  });
  await logAudit({ userId: g.user.id, action: 'placement_create', entity: 'placement', entityId: created.id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, placement: created }, { status: 201 });
}
