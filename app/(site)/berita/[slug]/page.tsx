import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getArticleBySlug, getRelated, urlGambar } from '@/lib/queries';
import { formatTanggalWaktu } from '@/lib/format';
import { ArticleGrid } from '@/components/site/ListParts';
import { ArticleCover, FontSizeControl, ShareButtons, ViewTracker } from '@/components/site/ArticleClients';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) return { title: 'Berita tidak ditemukan' };
  const url = `${SITE_URL}/berita/${a.slug}`;
  const img = a.cover ? `${SITE_URL}${urlGambar(a.cover.key)}` : `${SITE_URL}/icons/icon-512.png`;
  const published = a.publishedAt ? new Date(a.publishedAt) : undefined;
  return {
    title: a.title,
    description: a.excerpt,
    alternates: { canonical: `/berita/${a.slug}` },
    openGraph: {
      type: 'article',
      title: a.title,
      description: a.excerpt,
      url,
      publishedTime: published?.toISOString(),
      modifiedTime: a.updatedAt.toISOString(),
      authors: [a.author.name],
      section: a.category?.name,
      tags: a.tags.map((t) => t.tag.name),
      images: [{ url: img, alt: a.cover?.alt || a.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: a.title,
      description: a.excerpt,
      images: [img],
    },
  };
}

export default async function BeritaPage({ params }: Props) {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) notFound();
  const related = await getRelated(a, 4);
  const url = `${SITE_URL}/berita/${a.slug}`;
  const published = a.publishedAt ? new Date(a.publishedAt) : a.createdAt;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: a.title,
    description: a.excerpt,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    datePublished: published.toISOString(),
    dateModified: a.updatedAt.toISOString(),
    articleSection: a.category?.name,
    author: [{ '@type': 'Person', name: a.author.name }],
    editor: a.editor ? { '@type': 'Person', name: a.editor.name } : undefined,
    publisher: {
      '@type': 'Organization',
      name: 'GUGAH.CO',
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/icons/icon-512.png` },
    },
    image: a.cover ? [`${SITE_URL}${urlGambar(a.cover.key)}`] : [`${SITE_URL}/icons/icon-512.png`],
    keywords: a.tags.map((t) => t.tag.name).join(', '),
  };

  return (
    <div id="view">
      <a className="v-back" href="/">
        ← Kembali ke Beranda
      </a>
      <article className="v-article">
        <span className="chip">{a.category?.name ?? 'Berita'}</span>
        <h1>{a.title}</h1>
        <p className="meta art-meta">
          <span>
            Penulis: <b>{a.author.name}</b>
          </span>
          <span>
            Editor: <b>{a.editor?.name ?? '-'}</b>
          </span>
          <span>Terbit: {formatTanggalWaktu(published)}</span>
          {a.updatedAt.getTime() - published.getTime() > 60_000 && (
            <span>Diperbarui: {formatTanggalWaktu(a.updatedAt)}</span>
          )}
        </p>
        <FontSizeControl />
        {a.cover && (
          <ArticleCover src={urlGambar(a.cover.key)} alt={a.cover.alt || a.title} credit={a.cover.credit} />
        )}
        <div className="art-body" dangerouslySetInnerHTML={{ __html: a.body }} />
        {a.tags.length > 0 && (
          <div className="art-tags">
            {a.tags.map((t) => (
              <a key={t.tag.slug} href={`/cari?q=${encodeURIComponent(t.tag.name)}`}>
                #{t.tag.name}
              </a>
            ))}
          </div>
        )}
        <ShareButtons url={url} title={a.title} />
      </article>

      {related.length > 0 && (
        <section>
          <h2 className="v-title">Berita Lainnya</h2>
          <ArticleGrid items={related} />
        </section>
      )}
      <ViewTracker slug={a.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
