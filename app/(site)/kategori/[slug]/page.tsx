import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { listPublished } from '@/lib/queries';
import { ArticleGrid, Pager } from '@/components/site/ListParts';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = await prisma.category.findUnique({ where: { slug } });
  if (!cat) return { title: 'Kategori tidak ditemukan' };
  return {
    title: `Berita ${cat.name}`,
    description: `Kumpulan berita kategori ${cat.name} terbaru dari GUGAH.CO.`,
    alternates: { canonical: `/kategori/${cat.slug}` },
    openGraph: { title: `Berita ${cat.name} - GUGAH.CO`, url: `/kategori/${cat.slug}` },
  };
}

export default async function KategoriPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = await prisma.category.findUnique({ where: { slug } });
  if (!cat) notFound();
  const page = Number(sp.page) || 1;
  const data = await listPublished({ categoryId: cat.id, page, perPage: 9 });
  return (
    <div id="view">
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
