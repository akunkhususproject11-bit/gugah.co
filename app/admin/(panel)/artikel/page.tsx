import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { ArticleStatus } from '@/lib/types';
import { countRows, getRows, type Cond } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth';
import { isEditor, STATUS_LABEL } from '@/lib/rbac';
import { formatTanggalWaktu } from '@/lib/format';
import { AdmHero } from '@/components/admin/AdmHero';
import { Icon } from '@/components/admin/Icon';
import { AdminFlash } from '@/components/admin/AdminFlash';

export const metadata: Metadata = { title: 'Artikel' };

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string; pesan?: string; tipe?: string }> };
const STATUSES: ArticleStatus[] = ['draft', 'review', 'scheduled', 'published', 'archived'];
const PER_PAGE = 20;

export default async function AdminArtikelPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as ArticleStatus) ? (sp.status as ArticleStatus) : '';
  const q = (sp.q ?? '').trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);

  const conds: Cond[] = [];
  if (!isEditor(user.role)) conds.push(['author_id', `eq.${user.id}`]);
  if (status) conds.push(['status', `eq.${status}`]);
  const qs2 = q.replace(/[,()*]/g, ' ').trim();
  if (qs2) conds.push(['or', `(title.ilike.*${qs2}*,slug.ilike.*${qs2}*)`]);

  const [total, items] = await Promise.all([
    countRows('articles', conds),
    getRows<{
      id: string;
      slug: string;
      title: string;
      status: ArticleStatus;
      publishedAt: Date | null;
      updatedAt: Date;
      category: { name: string } | null;
      author: { name: string };
      editor: { name: string } | null;
    }>('articles', {
      conds,
      order: 'updated_at.desc',
      limit: PER_PAGE,
      offset: (page - 1) * PER_PAGE,
      select:
        'id,slug,title,status,published_at,updated_at,category:categories!articles_category_id_fkey(name),author:users!articles_author_id_fkey(name),editor:users!articles_editor_id_fkey(name)',
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  const qs = (p: { status?: string; q?: string; page?: number }) => {
    const sp2 = new URLSearchParams();
    if (p.status) sp2.set('status', p.status);
    if (p.q) sp2.set('q', p.q);
    if (p.page && p.page > 1) sp2.set('page', String(p.page));
    const s = sp2.toString();
    return s ? `/admin/artikel?${s}` : '/admin/artikel';
  };

  return (
    <>
      <AdmHero
        icon="file"
        title="Artikel"
        subtitle={`${isEditor(user.role) ? 'Semua artikel redaksi.' : 'Artikel milik Anda.'} ${total} artikel.`}
      />

      <AdminFlash pesan={sp.pesan} tipe={sp.tipe} />

      <div className="adm-tabs">
        <a href={qs({ q })} className={!status ? 'on' : undefined}>
          Semua
        </a>
        {STATUSES.map((s) => (
          <a key={s} href={qs({ status: s, q })} className={status === s ? 'on' : undefined}>
            {STATUS_LABEL[s]}
          </a>
        ))}
      </div>

      <form className="adm-toolbar" method="get" action="/admin/artikel">
        {status && <input type="hidden" name="status" value={status} />}
        <input className="adm-input grow" type="search" name="q" defaultValue={q} placeholder="Cari judul atau slug…" style={{ maxWidth: 340 }} />
        <button className="adm-btn ghost" type="submit">
          <Icon name="search" />
          Cari
        </button>
        <a className="adm-btn" href="/admin/artikel/baru" style={{ marginLeft: 'auto' }}>
          <Icon name="plus" />
          Tulis Artikel
        </a>
      </form>

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Judul</th>
                <th>Kategori</th>
                <th>Penulis</th>
                <th>Status</th>
                <th>Terbit</th>
                <th>Diperbarui</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="adm-muted">
                    Belum ada artikel.
                  </td>
                </tr>
              )}
              {items.map((a) => (
                <tr key={a.id}>
                  <td>
                    <a className="ttl" href={`/admin/artikel/${a.id}`}>
                      {a.title}
                    </a>
                    <div className="num">/berita/{a.slug}</div>
                  </td>
                  <td>{a.category?.name ?? '-'}</td>
                  <td>
                    {a.author.name}
                    {a.editor && <div className="num">Editor: {a.editor.name}</div>}
                  </td>
                  <td>
                    <span className={`adm-badge st-${a.status}`}>{STATUS_LABEL[a.status]}</span>
                  </td>
                  <td>{a.publishedAt ? formatTanggalWaktu(a.publishedAt) : '-'}</td>
                  <td>{formatTanggalWaktu(a.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="v-pager" style={{ marginTop: 16 }}>
            {page > 1 ? <a href={qs({ status, q, page: page - 1 })}>‹ Sebelumnya</a> : <span className="off">‹ Sebelumnya</span>}
            <span className="on">
              {page} / {pages}
            </span>
            {page < pages ? <a href={qs({ status, q, page: page + 1 })}>Berikutnya ›</a> : <span className="off">Berikutnya ›</span>}
          </div>
        )}
      </div>
    </>
  );
}
