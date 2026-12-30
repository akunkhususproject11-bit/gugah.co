import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPage } from '@/lib/queries';
import { PageHero, RedaksiHero, KontakHero, KontakBody, excerptOf, paragraphsOf } from '@/components/site/PageHero';
import { Skyline } from '@/components/site/Deco';

type Props = { params: Promise<{ halaman: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { halaman } = await params;
  const page = await getPage(halaman);
  if (!page) return { title: 'Halaman tidak ditemukan' };
  return {
    title: page.title,
    description: page.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160),
    alternates: { canonical: `/${page.slug}` },
    openGraph: { title: `${page.title} - GUGAH.CO`, url: `/${page.slug}` },
  };
}

export default async function HalamanStatis({ params }: Props) {
  const { halaman } = await params;
  const page = await getPage(halaman);
  if (!page) notFound();
  const paras = paragraphsOf(page.body);

  if (page.slug === 'kontak') {
    return (
      <main className="static-page">
        <KontakHero />
        <KontakBody />
        <div className="page-deco">
          <Skyline />
        </div>
      </main>
    );
  }

  if (page.slug === 'redaksi') {
    return (
      <main className="static-page">
        <RedaksiHero description={paras[0] ?? excerptOf(page.body)} description2={paras[1]} />
        {paras.length > 2 && (
          <section className="pcontent" id="konten">
            <div className="art-body" dangerouslySetInnerHTML={{ __html: page.body }} />
          </section>
        )}
        <div className="page-deco">
          <Skyline />
        </div>
      </main>
    );
  }

  return (
    <main className="static-page">
      <PageHero
        title={page.title}
        description={paras[0] ?? excerptOf(page.body)}
        description2={paras[1]}
        cta="Selengkapnya"
        ctaHref="#konten"
      />
      <section className="pcontent" id="konten">
        <div className="art-body" dangerouslySetInnerHTML={{ __html: page.body }} />
      </section>
      <div className="page-deco">
        <Skyline />
      </div>
    </main>
  );
}
