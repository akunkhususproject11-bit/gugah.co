import type { MetadataRoute } from 'next';
import { getSitemapData } from '@/lib/queries';
import { siteUrl } from '@/lib/seo';

// Dibuat saat request agar build tidak membutuhkan database.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { articles, categories, pages } = await getSitemapData();
  const SITE_URL = siteUrl();
  const now = new Date();
  // Waktu ubah terakhir mengikuti artikel yang paling baru diubah.
  let latest = now;
  for (const a of articles) {
    if (a.updatedAt && a.updatedAt.getTime() > latest.getTime()) latest = a.updatedAt;
  }
  return [
    { url: `${SITE_URL}/`, lastModified: latest, changeFrequency: 'hourly', priority: 1 },
    { url: `${SITE_URL}/indeks`, lastModified: latest, changeFrequency: 'hourly', priority: 0.7 },
    { url: `${SITE_URL}/galeri`, lastModified: now, changeFrequency: 'daily', priority: 0.6 },
    ...categories.map((c) => ({
      url: `${SITE_URL}/kategori/${c.slug}`,
      lastModified: latest,
      changeFrequency: 'hourly' as const,
      priority: 0.6,
    })),
    ...pages.map((p) => ({
      url: `${SITE_URL}/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.3,
    })),
    ...articles.map((a) => ({
      url: `${SITE_URL}/berita/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ];
}
