import type { Metadata } from 'next';
import { searchArticles } from '@/lib/queries';
import { ArticleGrid, Pager } from '@/components/site/ListParts';

export const metadata: Metadata = {
  title: 'Pencarian',
  description: 'Cari berita GUGAH.CO berdasarkan judul, ringkasan, dan isi berita.',
  alternates: { canonical: '/cari' },
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ q?: string; page?: string }> };
const PER_PAGE = 10;

export default async function CariPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const all = q ? await searchArticles(q, 60) : [];
  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const items = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <div id="view">
      <a className="v-back" href="/">
        ← Kembali ke Beranda
      </a>
      <h2 className="v-title">Pencarian</h2>
      <form className="v-search" method="get" action="/cari" role="search">
        <input type="search" name="q" defaultValue={q} placeholder="Cari berita, topik, atau kata kunci..." aria-label="Kata kunci pencarian" />
        <button type="submit">Cari</button>
      </form>
      {q ? (
        <>
          <p className="v-note">
            {total > 0 ? `${total} berita ditemukan untuk ` : 'Tidak ada berita yang cocok untuk '}
            <b>“{q}”</b>.
          </p>
          {items.length > 0 && <ArticleGrid items={items} />}
        </>
      ) : (
        <p className="v-note">Ketik kata kunci untuk mencari berita berdasarkan judul, ringkasan, dan isi.</p>
      )}
      <Pager page={page} pages={pages} basePath="/cari" query={{ q: q || undefined }} />
    </div>
  );
}
