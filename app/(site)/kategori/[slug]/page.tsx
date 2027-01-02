import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getOne } from '@/lib/supabase';
import type { Category } from '@/lib/types';
import { listPublished } from '@/lib/queries';
import { ArticleGrid, Pager } from '@/components/site/ListParts';
import { ROBOTS_NEWS, breadcrumbJsonLd, jsonLdString, siteUrl } from '@/lib/seo';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getOne<Category>('categories', { conds: [['slug', `eq.${slug}`]] });
  if (!cat) return { title: 'Kategori tidak ditemukan', robots: { index: false, follow: true } };
  const description = cat.tagline?.trim()
    ? `${cat.tagline} - kumpulan berita ${cat.name} terbaru di GUGAH.CO.`
    : `Kumpulan berita kategori ${cat.name} terbaru dari GUGAH.CO.`;
  return {
    title: `Berita ${cat.name}`,
    description,
    robots: ROBOTS_NEWS,
    alternates: { canonical: `/kategori/${cat.slug}` },
    openGraph: {
      title: `Berita ${cat.name} - GUGAH.CO`,
      description,
      url: `/kategori/${cat.slug}`,
    },
  };
}

export default async function KategoriPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = await getOne<Category>('categories', { conds: [['slug', `eq.${slug}`]] });
  if (!cat) notFound();
  const page = Number(sp.page) || 1;
  const data = await listPublished({ categoryId: cat.id, page, perPage: 9 });
  const breadcrumbLd = breadcrumbJsonLd([
    { name: 'Beranda', url: `${siteUrl()}/` },
    { name: cat.name, url: `${siteUrl()}/kategori/${cat.slug}` },
  ]);
  return (
    <div id="view">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd) }} />
      <a className="v-back" href="/">
        ← Kembali ke Beranda
      </a>
      <h2 className="v-title">{cat.name}</h2>
      {data.items.length ? (
        <ArticleGrid items={data.items} />
      ) : (
        <p className="v-empty">Belum ada berita di kategori ini.</p>
      )}
      <Pager page={data.page} pages={data.pages} basePath={`/kategori/${cat.slug}`} />
    </div>
  );
}
