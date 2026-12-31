import { NextResponse } from 'next/server';
import { countRows, deleteRows, getOne, insertRows } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** GET /api/likes?slug=... — jumlah suka artikel dan status suka pengguna. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get('slug')?.trim().slice(0, 200) ?? '';
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });
  const article = await getOne<{ id: string }>('articles', { select: 'id', conds: [['slug', `eq.${slug}`]] });
  if (!article) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });
  const user = await getCurrentUser();
  try {
    const count = await countRows('article_likes', [['article_id', `eq.${article.id}`]]);
    let liked = false;
    if (user) {
      const row = await getOne<{ articleId: string }>('article_likes', {
        select: 'article_id',
        conds: [
          ['article_id', `eq.${article.id}`],
          ['user_id', `eq.${user.id}`],
        ],
      });
      liked = Boolean(row);
    }
    return NextResponse.json({ count, liked });
  } catch {
    return NextResponse.json({ count: 0, liked: false });
  }
}

/** POST /api/likes { slug } — suka / batal suka (perlu login Google). */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Masuk dengan Google untuk menyukai artikel.' }, { status: 401 });

  let raw: { slug?: unknown };
  try {
    raw = (await req.json()) as { slug?: unknown };
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
  }
  const slug = typeof raw.slug === 'string' ? raw.slug.trim().slice(0, 200) : '';
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });
  const article = await getOne<{ id: string }>('articles', { select: 'id', conds: [['slug', `eq.${slug}`]] });
  if (!article) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });

  try {
    const existing = await getOne<{ articleId: string }>('article_likes', {
      select: 'article_id',
      conds: [
        ['article_id', `eq.${article.id}`],
        ['user_id', `eq.${user.id}`],
      ],
    });
    if (existing) {
      await deleteRows('article_likes', [
        ['article_id', `eq.${article.id}`],
        ['user_id', `eq.${user.id}`],
      ]);
    } else {
      await insertRows('article_likes', [{ articleId: article.id, userId: user.id }]);
    }
    const count = await countRows('article_likes', [['article_id', `eq.${article.id}`]]);
    return NextResponse.json({ count, liked: !existing });
  } catch {
    return NextResponse.json({ error: 'Komponen suka belum siap. Jalankan SQL suka di Supabase.' }, { status: 500 });
  }
}
