import { NextResponse } from 'next/server';
import type { PlacementType } from '@/lib/types';
import { countRows, getOne, getRows, insertRows, type Cond } from '@/lib/supabase';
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
  const conds: Cond[] = TYPES.includes(type as PlacementType) ? [['type', `eq.${type}`]] : [];
  const items = await getRows('placements', {
    select:
      '*,article:articles!placements_article_id_fkey(id,title,slug,status,published_at),category:categories!placements_category_id_fkey(id,name)',
    conds,
    order: 'type.asc,position.asc,created_at.asc',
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
      const cat = await getOne<{ id: string }>('categories', { select: 'id', conds: [['id', `eq.${categoryId}`]] });
      if (!cat) return err('Kategori tidak ditemukan.');
      if (articleId) {
        const a = await getOne<{ id: string; categoryId: string | null }>('articles', {
          select: 'id,category_id',
          conds: [['id', `eq.${articleId}`]],
        });
        if (!a || a.categoryId !== categoryId) return err('Artikel utama harus dari kategori yang dipilih.');
        leadId = articleId;
      }
    } else {
      // Sorotan Rekomendasi (categoryId null) hanya boleh satu.
      const ada = await getOne<{ id: string }>('placements', {
        select: 'id',
        conds: [
          ['type', 'eq.story'],
          ['category_id', 'is.null'],
        ],
      });
      if (ada) return err('Sorotan Rekomendasi untuk story sudah ada.');
      categoryId = null;
      if (articleId) return err('Sorotan Rekomendasi memakai daftar Rekomendasi, bukan artikel.');
    }
  } else {
    if (!articleId) return err('Pilih artikel terlebih dahulu.');
    const artikel = await getOne<{ id: string; status: string }>('articles', {
      select: 'id,status',
      conds: [['id', `eq.${articleId}`]],
    });
    if (!artikel) return err('Artikel tidak ditemukan.');
    if (!['published', 'scheduled'].includes(artikel.status)) {
      return err('Hanya artikel yang sudah terbit atau terjadwal yang dapat ditempatkan.');
    }
    if (type === 'headline') {
      const jumlah = await countRows('placements', [['type', 'eq.headline']]);
      if (jumlah >= 4) return err('Headline maksimal 4 slide. Hapus salah satu terlebih dahulu.');
      const ada = await getOne<{ id: string }>('placements', {
        select: 'id',
        conds: [
          ['type', 'eq.headline'],
          ['article_id', `eq.${articleId}`],
        ],
      });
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
    const last = await getOne<{ position: number }>('placements', {
      select: 'position',
      conds: [['type', `eq.${type}`]],
      order: 'position.desc',
    });
    position = (last?.position ?? -1) + 1;
  }

  const [created] = await insertRows('placements', [
    {
      type,
      articleId: type === 'story' ? leadId : articleId,
      categoryId: type === 'story' ? categoryId : null,
      position: Math.floor(position),
      startsAt: startsAt ?? null,
      endsAt: endsAt ?? null,
    },
  ]);
  await logAudit({
    userId: g.user.id,
    action: 'placement_create',
    entity: 'placement',
    entityId: (created as { id?: string })?.id ?? null,
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, placement: created }, { status: 201 });
}
