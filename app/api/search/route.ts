import { NextResponse } from 'next/server';
import { searchArticles, urlGambar } from '@/lib/queries';

/** GET /api/search?q=kata+kunci — pencarian full-text PostgreSQL. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
  const limitRaw = Number(url.searchParams.get('limit') ?? 20);
  const limit = Math.min(50, Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 20));
  if (!q) {
    return NextResponse.json({ query: '', total: 0, results: [] });
  }
  const items = await searchArticles(q, limit);
  return NextResponse.json({
    query: q,
    total: items.length,
    results: items.map((a) => ({
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      category: a.category?.name ?? null,
      publishedAt: a.publishedAt,
      image: urlGambar(a.cover?.key) || null,
      url: `/berita/${a.slug}`,
    })),
  });
}
