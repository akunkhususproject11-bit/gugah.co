import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hariIniWib } from '@/lib/format';

/** POST /api/views { slug } — menambah jumlah baca harian artikel (untuk Terpopuler 7 hari). */
export async function POST(req: Request) {
  let body: { slug?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
  }
  const slug = typeof body.slug === 'string' ? body.slug.trim().slice(0, 200) : '';
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });

  const now = new Date();
  const article = await prisma.article.findFirst({
    where: { slug, status: { in: ['published', 'scheduled'] }, publishedAt: { lte: now } },
    select: { id: true },
  });
  if (!article) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });

  const date = hariIniWib(now);
  await prisma.articleView.upsert({
    where: { articleId_date: { articleId: article.id, date } },
    update: { count: { increment: 1 } },
    create: { articleId: article.id, date, count: 1 },
  });
  return NextResponse.json({ ok: true });
}
