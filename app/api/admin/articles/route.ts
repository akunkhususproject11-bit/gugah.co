import { NextResponse } from 'next/server';
import type { ArticleStatus, Role } from '@/lib/types';
import { countRows, getOne, getRows, insertRows, type Cond } from '@/lib/supabase';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { isEditor } from '@/lib/rbac';
import { sanitizeHtml, plainText } from '@/lib/sanitize';
import { uniqueSlug } from '@/lib/slug';
import { hasForbiddenContent, looksLikeSqlInjection } from '@/lib/security';
import { checkContentSafety, contentSafetyMessage } from '@/lib/contentSafety';
import { saveRevision, statusSnapshot, syncTags } from '@/lib/articles';

const STATUSES: ArticleStatus[] = ['draft', 'review', 'scheduled', 'published', 'archived'];

const ADMIN_LIST_SELECT =
  'id,slug,title,status,published_at,updated_at,category:categories!articles_category_id_fkey(name),author:users!articles_author_id_fkey(name),editor:users!articles_editor_id_fkey(name)';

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

  const conds: Cond[] = [];
  if (!isEditor(user.role)) conds.push(['author_id', `eq.${user.id}`]);
  if (STATUSES.includes(status as ArticleStatus)) conds.push(['status', `eq.${status}`]);
  const qs = q.replace(/[,()*]/g, ' ').trim();
  if (qs) conds.push(['or', `(title.ilike.*${qs}*,slug.ilike.*${qs}*)`]);

  const [total, items] = await Promise.all([
    countRows('articles', conds),
    getRows('articles', {
      select: ADMIN_LIST_SELECT,
      conds,
      order: 'updated_at.desc',
      limit: perPage,
      offset: (page - 1) * perPage,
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
  const titleSafety = checkContentSafety(title);
  if (!titleSafety.safe) return NextResponse.json({ error: contentSafetyMessage(titleSafety.flagged) }, { status: 400 });

  const rawBody = typeof body.body === 'string' ? body.body : '';
  if (hasForbiddenContent(rawBody)) return NextResponse.json({ error: 'Isi artikel mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  const bodySafety = checkContentSafety(plainText(rawBody));
  if (!bodySafety.safe) return NextResponse.json({ error: contentSafetyMessage(bodySafety.flagged) }, { status: 400 });
  const isi = sanitizeHtml(rawBody);
  let excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim().slice(0, 400) : '';
  if (excerpt) {
    if (hasForbiddenContent(excerpt)) return NextResponse.json({ error: 'Ringkasan mengandung tautan yang tidak diizinkan.' }, { status: 400 });
    const excerptSafety = checkContentSafety(excerpt);
    if (!excerptSafety.safe) return NextResponse.json({ error: contentSafetyMessage(excerptSafety.flagged) }, { status: 400 });
  }
  if (!excerpt) excerpt = plainText(isi).slice(0, 200);

  let categoryId: string | null = null;
  if (typeof body.categoryId === 'string' && body.categoryId) {
    const cat = await getOne<{ id: string }>('categories', { select: 'id', conds: [['id', `eq.${body.categoryId}`]] });
    if (!cat) return NextResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 400 });
    categoryId = cat.id;
  }
  let coverMediaId: string | null = null;
  if (typeof body.coverMediaId === 'string' && body.coverMediaId) {
    const m = await getOne<{ id: string }>('media', { select: 'id', conds: [['id', `eq.${body.coverMediaId}`]] });
    if (!m) return NextResponse.json({ error: 'Media sampul tidak ditemukan.' }, { status: 400 });
    coverMediaId = m.id;
  }

  const tags = Array.isArray(body.tags) ? (body.tags.filter((t) => typeof t === 'string') as string[]) : [];
  for (const t of tags) {
    if (hasForbiddenContent(t)) return NextResponse.json({ error: 'Tag mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  }
  const slug = await uniqueSlug(title, async (s) =>
    Boolean(await getOne<{ id: string }>('articles', { select: 'id', conds: [['slug', `eq.${s}`]] }))
  );

  const [article] = await insertRows<{
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    body: string;
    status: ArticleStatus;
  }>('articles', [
    { slug, title, excerpt, body: isi, status: 'draft', categoryId, authorId: user.id, coverMediaId },
  ]);
  await syncTags(article.id, tags, user.role as Role);
  await saveRevision(article.id, user.id, statusSnapshot(article), 'Draf dibuat');

  await logAudit({ userId: user.id, action: 'article_create', entity: 'article', entityId: article.id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, id: article.id, slug: article.slug }, { status: 201 });
}
