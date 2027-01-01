import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows } from '@/lib/supabase';
import type { Tag } from '@/lib/types';
import { getCurrentUser } from '@/lib/auth';
import { isEditor } from '@/lib/rbac';
import { buatKategori, hapusKategori, hapusTag, setujuiTag, ubahKategori } from '@/app/admin/actions';
import { AdmHero } from '@/components/admin/AdmHero';
import { AdminFlash } from '@/components/admin/AdminFlash';

export const metadata: Metadata = { title: 'Kategori & Tag' };

type Props = { searchParams: Promise<{ pesan?: string; tipe?: string }> };

export default async function AdminKategoriPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isEditor(user.role)) redirect('/admin');
  const sp = await searchParams;

  const [catRows, tagRows, articleRows] = await Promise.all([
    getRows<{
      id: string;
      name: string;
      slug: string;
      parentId: string | null;
      sortOrder: number;
    }>('categories', {
      order: 'sort_order.asc,name.asc',
      select: 'id,name,slug,parent_id,sort_order',
    }),
    getRows<Tag & { articles: { articleId: string }[] }>('tags', {
      order: 'proposed.desc,name.asc',
      select: '*,articles:article_tags(article_id)',
    }),
    getRows<{ categoryId: string | null }>('articles', {
      select: 'category_id',
    }),
  ]);
  const articleCountByCat = new Map<string, number>();
  for (const a of articleRows) {
    if (a.categoryId) articleCountByCat.set(a.categoryId, (articleCountByCat.get(a.categoryId) ?? 0) + 1);
  }
  const childrenCountByParent = new Map<string, number>();
  for (const c of catRows) {
    if (c.parentId) childrenCountByParent.set(c.parentId, (childrenCountByParent.get(c.parentId) ?? 0) + 1);
  }
  const catById = new Map(catRows.map((c) => [c.id, c]));
  const categories = catRows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    parent: c.parentId ? { name: catById.get(c.parentId)?.name ?? '' } : null,
    _count: { articles: articleCountByCat.get(c.id) ?? 0, children: childrenCountByParent.get(c.id) ?? 0 },
  }));
  const tags = tagRows.map(({ articles, ...t }) => ({
    ...t,
    _count: { articles: articles?.length ?? 0 },
  }));

  const induk = categories.filter((c) => !c.parentId);
  const usulan = tags.filter((t) => t.proposed);

  return (
    <>
      <AdmHero
        icon="tag"
        title="Kategori & Tag"
        subtitle={`Kelola kategori (termasuk subkategori daerah) dan setujui usulan tag dari penulis (${usulan.length} usulan menunggu).`}
      />

      <AdminFlash pesan={sp.pesan} tipe={sp.tipe} />

      <div className="adm-card">
        <h2>Tambah kategori</h2>
        <form action={buatKategori}>
          <div className="adm-row">
            <div className="adm-field">
              <label htmlFor="cat-name">Nama</label>
              <input id="cat-name" name="name" className="adm-input" required maxLength={60} />
            </div>
            <div className="adm-field">
              <label htmlFor="cat-slug">Slug (opsional)</label>
              <input id="cat-slug" name="slug" className="adm-input" placeholder="otomatis dari nama" maxLength={60} />
            </div>
            <div className="adm-field">
              <label htmlFor="cat-parent">Induk (opsional)</label>
              <select id="cat-parent" name="parentId" className="adm-select" defaultValue="">
                <option value="">— Kategori utama —</option>
                {induk.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="adm-field" style={{ maxWidth: 110 }}>
              <label htmlFor="cat-sort">Urutan</label>
              <input id="cat-sort" name="sortOrder" type="number" className="adm-input" defaultValue={0} />
            </div>
            <button className="adm-btn" type="submit">
              Tambah
            </button>
          </div>
        </form>
      </div>

      <div className="adm-card">
        <h2>Daftar kategori ({categories.length})</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Nama & slug</th>
                <th>Induk</th>
                <th>Urutan</th>
                <th>Artikel</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>
                    <form action={ubahKategori} id={`cat-${c.id}`} className="adm-row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={c.id} />
                      <input name="name" className="adm-input" defaultValue={c.name} style={{ minWidth: 130 }} aria-label="Nama kategori" />
                      <input name="slug" className="adm-input" defaultValue={c.slug} style={{ minWidth: 120 }} aria-label="Slug kategori" />
                    </form>
                  </td>
                  <td>
                    <select form={`cat-${c.id}`} name="parentId" className="adm-select" defaultValue={c.parentId ?? ''} style={{ minWidth: 130 }} aria-label="Induk kategori">
                      <option value="">— Utama —</option>
                      {induk
                        .filter((p) => p.id !== c.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td>
                    <input form={`cat-${c.id}`} name="sortOrder" type="number" className="adm-input" defaultValue={c.sortOrder} style={{ width: 74 }} aria-label="Urutan" />
                  </td>
                  <td>
                    {c._count.articles}
                    {c._count.children > 0 && <div className="num">{c._count.children} subkategori</div>}
                  </td>
                  <td>
                    <div className="adm-actions" style={{ marginTop: 0 }}>
                      <button form={`cat-${c.id}`} className="adm-btn soft sm" type="submit">
                        Simpan
                      </button>
                      <form action={hapusKategori} style={{ display: 'inline' }}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="adm-btn danger sm" type="submit">
                          Hapus
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="adm-muted" style={{ marginBottom: 0 }}>
          Menghapus kategori tidak menghapus artikel; artikel terkait menjadi tanpa kategori.
        </p>
      </div>

      <div className="adm-card">
        <h2>Tag ({tags.length})</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Tag</th>
                <th>Status</th>
                <th>Artikel</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tags.length === 0 && (
                <tr>
                  <td colSpan={4} className="adm-muted">
                    Belum ada tag.
                  </td>
                </tr>
              )}
              {tags.map((t) => (
                <tr key={t.id}>
                  <td>
                    <div className="ttl">{t.name}</div>
                    <div className="num">{t.slug}</div>
                  </td>
                  <td>
                    <span className={`adm-badge ${t.proposed ? 'st-review' : 'st-published'}`}>{t.proposed ? 'Usulan penulis' : 'Disetujui'}</span>
                  </td>
                  <td>{t._count.articles}</td>
                  <td>
                    <div className="adm-actions" style={{ marginTop: 0 }}>
                      {t.proposed && (
                        <form action={setujuiTag}>
                          <input type="hidden" name="id" value={t.id} />
                          <button className="adm-btn sm" type="submit">
                            Setujui
                          </button>
                        </form>
                      )}
                      <form action={hapusTag}>
                        <input type="hidden" name="id" value={t.id} />
                        <button className="adm-btn danger sm" type="submit">
                          Hapus
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
