import { NextResponse } from 'next/server';
import { getOne, getRows, insertRows } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth';
import { cleanText, looksLikeSqlInjection } from '@/lib/security';

export const dynamic = 'force-dynamic';

type CommentListItem = {
  id: string;
  body: string;
  createdAt: Date | string;
  author: { name: string } | null;
};

/** GET /api/comments?slug=... — daftar komentar satu artikel. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get('slug')?.trim().slice(0, 200) ?? '';
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });
  const article = await getOne<{ id: string }>('articles', {
    select: 'id',
    conds: [['slug', `eq.${slug}`]],
  });
  if (!article) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });
  try {
    const rows = await getRows<CommentListItem>('comments', {
      select: 'id,body,created_at,author:users!comments_user_id_fkey(name)',
      conds: [['article_id', `eq.${article.id}`]],
      order: 'created_at.asc',
      limit: 200,
    });
    const items = rows.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      author: { name: r.author?.name ?? 'Pembaca' },
    }));
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

/** POST /api/comments { slug, body } — kirim komentar sebagai pengguna yang login. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Masuk dengan Google untuk berkomentar.' }, { status: 401 });

  let raw: { slug?: unknown; body?: unknown };
  try {
    raw = (await req.json()) as { slug?: unknown; body?: unknown };
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
  }
  const slug = typeof raw.slug === 'string' ? raw.slug.trim().slice(0, 200) : '';
  const body = cleanText(raw.body, 2000).replace(/\r\n/g, '\n').trim();
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });
  if (body.length < 2) return NextResponse.json({ error: 'Komentar minimal 2 karakter.' }, { status: 400 });
  if (looksLikeSqlInjection(body)) return NextResponse.json({ error: 'Komentar tidak valid.' }, { status: 400 });

  const article = await getOne<{ id: string }>('articles', {
    select: 'id',
    conds: [['slug', `eq.${slug}`]],
  });
  if (!article) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });

  try {
    const [created] = await insertRows<{ id: string; body: string; createdAt: Date | string }>('comments', [
      { articleId: article.id, userId: user.id, body },
    ]);
    return NextResponse.json(
      {
        comment: {
          id: created.id,
          body: created.body,
          createdAt: created.createdAt instanceof Date ? created.createdAt.toISOString() : String(created.createdAt),
          author: { name: user.name },
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Komponen komentar belum siap. Jalankan SQL komentar di Supabase.' }, { status: 500 });
  }
}
