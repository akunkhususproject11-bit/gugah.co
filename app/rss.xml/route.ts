import { getRows } from '@/lib/supabase';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** RSS 2.0 berisi 30 berita terbaru. */
// Dibuat saat request agar build tidak membutuhkan database.
export const dynamic = 'force-dynamic';

export async function GET() {
  const now = new Date();
  const articles = await getRows<{
    slug: string;
    title: string;
    excerpt: string;
    publishedAt: Date | null;
    category: { name: string } | null;
  }>('articles', {
    conds: [
      ['status', 'in.(published,scheduled)'],
      ['published_at', `lte.${now.toISOString()}`],
    ],
    order: 'published_at.desc',
    select: 'slug,title,excerpt,published_at,category:categories!articles_category_id_fkey(name)',
    limit: 30,
  });
  const items = articles
    .map(
      (a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>${esc(`${SITE_URL}/berita/${a.slug}`)}</link>
      <guid isPermaLink="true">${esc(`${SITE_URL}/berita/${a.slug}`)}</guid>
      <pubDate>${(a.publishedAt ?? now).toUTCString()}</pubDate>
      ${a.category ? `<category>${esc(a.category.name)}</category>` : ''}
      <description>${esc(a.excerpt)}</description>
    </item>`
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>GUGAH.CO - Informasi Aktual, Terpercaya, dan Inspiratif</title>
    <link>${esc(SITE_URL)}/</link>
    <atom:link href="${esc(SITE_URL)}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>Portal berita: informasi aktual, terpercaya, dan inspiratif.</description>
    <language>id</language>
    <lastBuildDate>${now.toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  });
}
