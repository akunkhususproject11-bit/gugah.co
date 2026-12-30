import { prisma } from '@/lib/prisma';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Google News sitemap: artikel terbit dalam 48 jam terakhir. */
// Dibuat saat request agar build tidak membutuhkan database.
export const dynamic = 'force-dynamic';

export async function GET() {
  const now = new Date();
  const since = new Date(now.getTime() - 48 * 3600 * 1000);
  const articles = await prisma.article.findMany({
    where: { status: { in: ['published', 'scheduled'] }, publishedAt: { lte: now, gte: since } },
    orderBy: { publishedAt: 'desc' },
    select: { slug: true, title: true, publishedAt: true, category: { select: { name: true } } },
    take: 1000,
  });
  const urls = articles
    .map(
      (a) => `  <url>
    <loc>${esc(`${SITE_URL}/berita/${a.slug}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>GUGAH.CO</news:name>
        <news:language>id</news:language>
      </news:publication>
      <news:publication_date>${(a.publishedAt ?? now).toISOString()}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
      ${a.category ? `<news:keywords>${esc(a.category.name)}</news:keywords>` : ''}
    </news:news>
  </url>`
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  });
}
