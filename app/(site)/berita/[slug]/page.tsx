import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getArticleBySlug, getLatestHome, getPopularWithViews, getRelated, urlGambar } from '@/lib/queries';
import { formatTanggalBerita } from '@/lib/format';
import { getCurrentUser } from '@/lib/auth';
import { getComments } from '@/lib/comments';
import { getLikeInfo } from '@/lib/likes';
import { ArticleGrid } from '@/components/site/ListParts';
import { ArticleCover, Comments, FontSizeControl, LikeButton, ShareButtons, ViewTracker } from '@/components/site/ArticleClients';
import { LiveReaders } from '@/components/site/LiveReaders';
import { ROBOTS_NEWS, SITE_NAME, SITE_SOCIALS, breadcrumbJsonLd, jsonLdString } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

/** URL publik situs untuk metadata share: utamakan env, lalu ambil dari header permintaan. */
async function siteUrl(): Promise<string> {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/+$/, '');
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') || h.get('host');
    if (host) {
      const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
      return `${proto}://${host}`;
    }
  } catch {
    /* abaikan */
  }
  return 'http://localhost:3000';
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) return { title: 'Berita tidak ditemukan' };
  const site = await siteUrl();
  const url = `${site}/berita/${a.slug}`;
  const img = `${site}/api/og/${a.slug}`;
  const published = a.publishedAt ? new Date(a.publishedAt) : undefined;
  const shareTitle = `${a.title} - GUGAH.CO`;
  return {
    title: a.title,
    description: a.excerpt,
    keywords: a.tags.map((t) => t.tag.name),
    authors: [{ name: a.author.name }],
    robots: ROBOTS_NEWS,
    alternates: { canonical: `/berita/${a.slug}` },
    openGraph: {
      type: 'article',
      siteName: 'GUGAH.CO',
      locale: 'id_ID',
      title: shareTitle,
      description: a.excerpt,
      url,
      publishedTime: published?.toISOString(),
      modifiedTime: a.updatedAt.toISOString(),
      authors: [a.author.name],
      section: a.category?.name,
      tags: a.tags.map((t) => t.tag.name),
      images: [{ url: img, width: 1200, height: 630, alt: a.cover?.alt || a.title, type: 'image/jpeg' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description: a.excerpt,
      images: [{ url: img, width: 1200, height: 630, alt: a.cover?.alt || a.title }],
    },
  };
}

export default async function BeritaPage({ params }: Props) {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) notFound();
  const user = await getCurrentUser();
  const [related, popular, comments, likeInfo, latestAll] = await Promise.all([
    getRelated(a, 6),
    getPopularWithViews(6),
    getComments(a.id),
    getLikeInfo(a.id, user?.id),
    getLatestHome(),
  ]);
  const site = await siteUrl();
  const url = `${site}/berita/${a.slug}`;
  const published = a.publishedAt ? new Date(a.publishedAt) : a.createdAt;
  const latest = latestAll.filter((x) => x.id !== a.id).slice(0, 5);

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
      '@type': 'NewsMediaOrganization',
      name: SITE_NAME,
      url: `${site}/`,
      logo: { '@type': 'ImageObject', url: `${site}/icons/icon-512.png`, width: 512, height: 512 },
      sameAs: SITE_SOCIALS,
    },
    image: [`${site}/api/og/${a.slug}`],
    thumbnailUrl: `${site}/api/og/${a.slug}`,
    inLanguage: 'id-ID',
    isAccessibleForFree: true,
    keywords: a.tags.map((t) => t.tag.name).join(', '),
  };

  const breadcrumbLd = breadcrumbJsonLd([
    { name: 'Beranda', url: `${site}/` },
    ...(a.category ? [{ name: a.category.name, url: `${site}/kategori/${a.category.slug}` }] : []),
    { name: a.title, url },
  ]);

  return (
    <div className="art-page">
      <header className={`art-hero${a.cover ? '' : ' noimg'}`}>
        {a.cover && <ArticleCover src={urlGambar(a.cover.key)} alt={a.cover.alt || a.title} credit={a.cover.credit} />}
        <div className="art-hero-shade" />
        <div className="art-hero-body">
          <h1>{a.title}</h1>
          <p className="art-hero-meta">
            <span>
              <svg>
                <use href="#i-calendar" />
              </svg>
              {formatTanggalBerita(published)}
            </span>
            <i>•</i>
            <span>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
              </svg>
              Penulis: {a.author.name}
            </span>
            {a.editor && (
              <>
                <i>•</i>
                <span>
                  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                    <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
                  </svg>
                  Editor: {a.editor.name}
                </span>
              </>
            )}
          </p>
        </div>
      </header>

      <div className="art-layout">
        <article className="art-main">
          <div className="art-topbar">
            <ShareButtons url={url} title={a.title} />
            <FontSizeControl />
          </div>

          <div className="art-body" dangerouslySetInnerHTML={{ __html: a.body }} />

          {a.tags.length > 0 && (
            <div className="art-topics">
              <span className="at-label">
                <svg>
                  <use href="#i-chip" />
                </svg>
                Topik terkait:
              </span>
              <div className="at-list">
                {a.tags.map((t) => (
                  <a key={t.tag.slug} href={`/cari?q=${encodeURIComponent(t.tag.name)}`}>
                    {t.tag.name}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="art-actions">
            <div className="aa-left">
              <LikeButton slug={a.slug} initialCount={likeInfo.count} initialLiked={likeInfo.liked} />
              <a className="art-cmt-btn" href="#komentar">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v9c0 1.1-.9 2-2 2H9l-5 4v-4H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2Z" />
                </svg>
                Komentar ({comments.length})
              </a>
              <LiveReaders slug={a.slug} />
            </div>
          </div>

          <Comments slug={a.slug} user={user ? { name: user.name, email: user.email } : null} initial={comments} />

          {related.length > 0 && (
            <section className="art-related">
              <div className="art-sec-head">
                <h2>Berita Lainnya</h2>
                <a href="/indeks">
                  Lihat Semua{' '}
                  <svg>
                    <use href="#i-arrow" />
                  </svg>
                </a>
              </div>
              <ArticleGrid items={related} overlay />
            </section>
          )}
        </article>

        {latest.length > 0 && (
          <aside className="art-side">
            <section className="card art-latest">
              <div className="card-head">
                <h2>Berita Terbaru</h2>
                <a href="/indeks" aria-label="Lihat semua berita terbaru">
                  <svg>
                    <use href="#i-arrow" />
                  </svg>
                </a>
              </div>
              <ol>
                {latest.map((x, i) => (
                  <li key={x.id}>
                    <a href={`/berita/${x.slug}`}>
                      <b>{i + 1}</b>
                      <img src={urlGambar(x.cover?.key)} alt="" loading="lazy" decoding="async" />
                      <div>
                        <h3>{x.title}</h3>
                        <p className="meta">
                          <svg>
                            <use href="#i-clock" />
                          </svg>
                          {formatTanggalBerita(x.publishedAt)}
                        </p>
                      </div>
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        )}
      </div>

      {popular.length > 0 && (
        <section className="card art-popular">
          <div className="art-sec-head">
            <h2>
              <svg className="fire">
                <use href="#i-fire" />
              </svg>
              Terpopuler
            </h2>
            <a href="/indeks">
              Lihat Semua{' '}
              <svg>
                <use href="#i-arrow" />
              </svg>
            </a>
          </div>
          <ol>
            {popular.map((p, i) => (
              <li key={p.id}>
                <a href={`/berita/${p.slug}`}>
                  <b className={i === 0 ? 'top' : ''}>{i + 1}</b>
                  <img src={urlGambar(p.cover?.key)} alt="" loading="lazy" decoding="async" />
                  <div className="ap-info">
                    <h3>{p.title}</h3>
                    <p className="meta">
                      <svg>
                        <use href="#i-clock" />
                      </svg>
                      {formatTanggalBerita(p.publishedAt)}
                    </p>
                  </div>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      <ViewTracker slug={a.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd) }} />
    </div>
  );
}
