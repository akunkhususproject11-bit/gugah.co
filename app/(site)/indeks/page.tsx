import type { Metadata } from 'next';
import { listPublished } from '@/lib/queries';
import { ArticleGrid, Pager } from '@/components/site/ListParts';

export const metadata: Metadata = {
  title: 'Indeks Berita',
  description: 'Indeks seluruh berita GUGAH.CO. Saring berdasarkan tanggal terbit.',
  alternates: { canonical: '/indeks' },
};

type Props = {
  searchParams: Promise<{ page?: string; dari?: string; sampai?: string }>;
};

const tanggalValid = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '');

export default async function IndeksPage({ searchParams }: Props) {
  const sp = await searchParams;
  const dari = tanggalValid(sp.dari);
  const sampai = tanggalValid(sp.sampai);
  const page = Number(sp.page) || 1;

  const dariDate = dari ? new Date(`${dari}T00:00:00+07:00`) : null;
  const sampaiDate = sampai ? new Date(`${sampai}T23:59:59.999+07:00`) : null;
  const validDari = dariDate && !isNaN(dariDate.getTime()) ? dariDate : null;
  const validSampai = sampaiDate && !isNaN(sampaiDate.getTime()) ? sampaiDate : null;

  const data = await listPublished({ page, perPage: 12, dari: validDari, sampai: validSampai });

  return (
    <div id="view">
      <a className="v-back" href="/">
        ← Kembali ke Beranda
      </a>
      <h2 className="v-title">Indeks Berita</h2>
      <form className="v-filter" method="get" action="/indeks">
        <label>
          Dari tanggal
          <input type="date" name="dari" defaultValue={dari} />
        </label>
        <label>
          Sampai tanggal
          <input type="date" name="sampai" defaultValue={sampai} />
        </label>
        <button type="submit">Terapkan</button>
        {(dari || sampai) && <a href="/indeks">Reset</a>}
      </form>
      <p className="v-note">
        {data.total} berita ditemukan
        {validDari || validSampai ? ' pada rentang tanggal yang dipilih.' : '.'}
      </p>
      {data.items.length ? (
        <ArticleGrid items={data.items} />
      ) : (
        <p className="v-empty">Tidak ada berita pada rentang tanggal tersebut.</p>
      )}
      <Pager page={data.page} pages={data.pages} basePath="/indeks" query={{ dari: dari || undefined, sampai: sampai || undefined }} />
    </div>
  );
}
