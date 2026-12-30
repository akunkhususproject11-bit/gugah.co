import { NextResponse } from 'next/server';
import type { ArticleStatus, Prisma, Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { isEditor } from '@/lib/rbac';
import { sanitizeHtml, plainText } from '@/lib/sanitize';
import { uniqueSlug } from '@/lib/slug';
import { hasForbiddenContent, looksLikeSqlInjection } from '@/lib/security';
import { saveRevision, statusSnapshot, syncTags } from '@/lib/articles';

const STATUSES: ArticleStatus[] = ['draft', 'review', 'scheduled', 'published', 'archived'];

/** GET /api/admin/articles?status=&q=&page= — daftar artikel sesuai peran. */
export async function GET(req: Request) {
  const g = await guard(req);
  if (g.res) return g.res;
  const user = g.user;
  const url = new URL(req.url);
  const status = url.searchParams.get('status') ?? '';
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
  const perPage = 20;

  const where: Prisma.ArticleWhereInput = {};
  if (!isEditor(user.role)) where.authorId = user.id;
  if (STATUSES.includes(status as ArticleStatus)) where.status = status as ArticleStatus;
  if (q) where.OR = [{ title: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }];

  const [total, items] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        publishedAt: true,
        updatedAt: true,
        category: { select: { name: true } },
        author: { select: { name: true } },
        editor: { select: { name: true } },
      },
    }),
  ]);
  return NextResponse.json({ items, total, page, pages: Math.max(1, Math.ceil(total / perPage)), perPage });
}

/** POST /api/admin/articles — buat draf baru (semua peran). */
export async function POST(req: Request) {
  const g = await guard(req);
  if (g.res) return g.res;
  const user = g.user;
  const body = await readJson<{
    title?: unknown;
    excerpt?: unknown;
    body?: unknown;
    categoryId?: unknown;
    coverMediaId?: unknown;
    tags?: unknown;
  }>(req);
  if (!body) return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
  if (title.length < 3) return NextResponse.json({ error: 'Judul minimal 3 karakter.' }, { status: 400 });
  if (hasForbiddenContent(title)) return NextResponse.json({ error: 'Judul mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  if (looksLikeSqlInjection(title)) return NextResponse.json({ error: 'Input tidak valid.' }, { status: 400 });

  const rawBody = typeof body.body === 'string' ? body.body : '';
  if (hasForbiddenContent(rawBody)) return NextResponse.json({ error: 'Isi artikel mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  const isi = sanitizeHtml(rawBody);
  let excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim().slice(0, 400) : '';
  if (excerpt) {
    if (hasForbiddenContent(excerpt)) return NextResponse.json({ error: 'Ringkasan mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  }
  if (!excerpt) excerpt = plainText(isi).slice(0, 200);

  let categoryId: string | null = null;
  if (typeof body.categoryId === 'string' && body.categoryId) {
    const cat = await prisma.category.findUnique({ where: { id: body.categoryId }, select: { id: true } });
    if (!cat) return NextResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 400 });
    categoryId = cat.id;
  }
  let coverMediaId: string | null = null;
  if (typeof body.coverMediaId === 'string' && body.coverMediaId) {
    const m = await prisma.media.findUnique({ where: { id: body.coverMediaId }, select: { id: true } });
    if (!m) return NextResponse.json({ error: 'Media sampul tidak ditemukan.' }, { status: 400 });
    coverMediaId = m.id;
  }

  const tags = Array.isArray(body.tags) ? (body.tags.filter((t) => typeof t === 'string') as string[]) : [];
  for (const t of tags) {
    if (hasForbiddenContent(t)) return NextResponse.json({ error: 'Tag mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  }
  const slug = await uniqueSlug(title, async (s) => Boolean(await prisma.article.findUnique({ where: { slug: s }, select: { id: true } })));

  const article = await prisma.$transaction(async (tx) => {
    const a = await tx.article.create({
      data: { slug, title, excerpt, body: isi, status: 'draft', categoryId, authorId: user.id, coverMediaId },
    });
    await syncTags(a.id, tags, user.role as Role, tx);
    await saveRevision(tx, a.id, user.id, statusSnapshot(a), 'Draf dibuat');
    return a;
  });

  await logAudit({ userId: user.id, action: 'article_create', entity: 'article', entityId: article.id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, id: article.id, slug: article.slug }, { status: 201 });
}
