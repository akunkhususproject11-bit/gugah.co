'use client';

import { useMemo, useState, type DragEvent, type FormEvent } from 'react';
import type { ArticleStatus, Role } from '@/lib/types';
import { formatTanggal } from '@/lib/format';
import { Icon } from './Icon';
import { AdminPopup, type AdminNotice } from './AdminPopup';

export type MediaItem = {
  id: string;
  key: string;
  mime: string;
  width: number;
  height: number;
  alt: string;
  credit: string;
  createdAt: string;
  uploader: string;
  articleId: string | null;
  articleTitle: string | null;
};

type Props = {
  initial: MediaItem[];
  role: Role;
  articles: { id: string; title: string; status: ArticleStatus }[];
  canDelete: boolean;
};

const variant = (key: string, suffix: string) => key.replace(/\.jpg$/, `-${suffix}.jpg`);
const PER_PAGE = 12;

export function MediaManager({ initial, role, articles, canDelete }: Props) {
  const [items, setItems] = useState<MediaItem[]>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [credit, setCredit] = useState('');
  const [articleId, setArticleId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<AdminNotice | null>(null);
  const [edits, setEdits] = useState<Record<string, { alt: string; credit: string }>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return items;
    return items.filter((m) =>
      [m.alt, m.credit, m.uploader, m.articleTitle ?? '', m.key].some((v) => v.toLowerCase().includes(term))
    );
  }, [items, q]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);
  const from = filtered.length === 0 ? 0 : (cur - 1) * PER_PAGE + 1;
  const to = Math.min(filtered.length, cur * PER_PAGE);

  const upload = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!file) {
      setMsg({ type: 'err', title: 'File belum dipilih', message: 'Pilih file gambar terlebih dahulu.' });
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set('file', file);
      fd.set('alt', alt);
      fd.set('credit', credit);
      if (articleId) fd.set('articleId', articleId);
      const res = await fetch('/api/admin/media', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal mengunggah', message: data.error || 'Gagal mengunggah.' });
        return;
      }
      const m = data.media;
      const art = articles.find((a) => a.id === m.articleId);
      setItems((prev) => [
        {
          id: m.id,
          key: m.key,
          mime: m.mime,
          width: m.width,
          height: m.height,
          alt: m.alt,
          credit: m.credit,
          createdAt: m.createdAt,
          uploader: 'Anda',
          articleId: m.articleId,
          articleTitle: art?.title ?? null,
        },
        ...prev,
      ]);
      setFile(null);
      setAlt('');
      setCredit('');
      setPage(1);
      setMsg({ type: 'ok', title: 'Foto diunggah', message: 'Varian crop 16:9 dan 9:16 dibuat otomatis.' });
      const input = document.getElementById('media-file') as HTMLInputElement | null;
      if (input) input.value = '';
    } catch {
      setMsg({ type: 'err', title: 'Koneksi gagal', message: 'Tidak dapat menghubungi server. Periksa koneksi Anda, lalu coba lagi.' });
    } finally {
      setBusy(false);
    }
  };

  const simpanMeta = async (m: MediaItem) => {
    const ed = edits[m.id];
    if (!ed) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/media/${m.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ed),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal menyimpan', message: data.error || 'Gagal menyimpan.' });
        return;
      }
      setItems((prev) => prev.map((x) => (x.id === m.id ? { ...x, alt: data.media.alt, credit: data.media.credit } : x)));
      setEdits((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
      setOpenId(null);
      setMsg({ type: 'ok', title: 'Perubahan disimpan', message: 'Alt text & kredit foto diperbarui.' });
    } finally {
      setBusy(false);
    }
  };

  const hapus = async (m: MediaItem) => {
    if (!window.confirm('Hapus permanen foto ini beserta varian crop-nya?')) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/media/${m.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal menghapus', message: data.error || 'Gagal menghapus.' });
        return;
      }
      setItems((prev) => prev.filter((x) => x.id !== m.id));
      setOpenId(null);
      setMsg({ type: 'ok', title: 'Foto dihapus', message: 'Foto beserta varian crop-nya sudah dihapus.' });
    } finally {
      setBusy(false);
    }
  };

  const pickFile = (f: File | null | undefined) => {
    if (f) setFile(f);
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    pickFile(e.dataTransfer.files?.[0]);
  };

  return (
    <>
      <AdminPopup notice={msg} onClose={() => setMsg(null)} />

      <section className="adm-card adm-upload-card">
        <div className="adm-card-head">
          <h2>
            <span className="adm-head-ico">
              <Icon name="upload" />
            </span>
            Unggah Foto
          </h2>
          {role === 'kontributor' && (
            <span className="adm-upload-note">Kontributor: foto hanya untuk draf milik Anda, maksimal 5 foto per artikel.</span>
          )}
        </div>
        <form onSubmit={upload}>
          <div className="adm-upload-row">
            <div className="adm-upload-file">
              <label
                className="adm-drop"
                htmlFor="media-file"
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
              >
                <input id="media-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pickFile(e.target.files?.[0])} />
                <span className="adm-drop-ico">
                  <Icon name="upload" />
                </span>
                {file ? (
                  <b className="adm-drop-file">{file.name}</b>
                ) : (
                  <>
                    <b>Drag &amp; drop gambar di sini</b>
                    <span>atau klik untuk memilih file</span>
                  </>
                )}
                <span className="adm-drop-btn">
                  <Icon name="image" />
                  Pilih File
                </span>
              </label>
              <small className="adm-upload-hint">Format: JPG, PNG, WEBP | Maks. 8 MB</small>
            </div>
            <div className="adm-field">
              <label htmlFor="media-alt">Alt Text (Deskripsi Foto)</label>
              <input
                id="media-alt"
                className="adm-input"
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
                maxLength={200}
                placeholder="Mis. Suasana rapat paripurna DPRD"
              />
            </div>
            <div className="adm-field">
              <label htmlFor="media-credit">Kredit Foto</label>
              <input
                id="media-credit"
                className="adm-input"
                value={credit}
                onChange={(e) => setCredit(e.target.value)}
                maxLength={200}
                placeholder="Mis. Dok. GUGAH.CO"
              />
            </div>
            <div className="adm-field">
              <label htmlFor="media-article">{role === 'kontributor' ? 'Untuk Draf Artikel' : 'Kaitkan ke Artikel (Opsional)'}</label>
              <select id="media-article" className="adm-select" value={articleId} onChange={(e) => setArticleId(e.target.value)}>
                <option value="">— Pilih Artikel —</option>
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>
            <button className="adm-btn adm-upload-btn" type="submit" disabled={busy}>
              <Icon name="upload" />
              {busy ? 'Mengunggah…' : 'Unggah'}
            </button>
          </div>
        </form>
      </section>

      <section className="adm-card adm-lib-card">
        <div className="adm-lib-head">
          <h2>
            <span className="adm-head-ico">
              <Icon name="image" />
            </span>
            Media Library ({items.length})
          </h2>
          <div className="adm-lib-tools">
            <label className="adm-searchbox">
              <Icon name="search" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari media..."
                aria-label="Cari media"
              />
            </label>
            <button
              type="button"
              className={`adm-viewbtn${view === 'grid' ? ' on' : ''}`}
              onClick={() => setView('grid')}
              aria-label="Tampilan kisi"
              aria-pressed={view === 'grid'}
            >
              <Icon name="grid" />
            </button>
            <button
              type="button"
              className={`adm-viewbtn${view === 'list' ? ' on' : ''}`}
              onClick={() => setView('list')}
              aria-label="Tampilan daftar"
              aria-pressed={view === 'list'}
            >
              <Icon name="list" />
            </button>
          </div>
        </div>

        {filtered.length === 0 && <p className="adm-muted">{items.length === 0 ? 'Belum ada media.' : 'Tidak ada media yang cocok.'}</p>}

        <div className={`adm-media-grid${view === 'list' ? ' is-list' : ''}`}>
          {shown.map((m) => {
            const ed = edits[m.id] ?? { alt: m.alt, credit: m.credit };
            const isUpload = m.key.startsWith('uploads/');
            const title = m.alt || m.credit || m.key.split('/').pop() || 'Media';
            const isOpen = openId === m.id;
            return (
              <article className="adm-media-card" key={m.id}>
                <a className="adm-media-thumb" href={`/media/${m.key}`} target="_blank" rel="noopener" aria-label={`Lihat ${title}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/media/${m.key}`} alt={m.alt} loading="lazy" />
                </a>
                <div className="body">
                  <div className="adm-media-title" title={title}>
                    {title}
                  </div>
                  <small className="adm-media-meta">
                    Diunggah: {formatTanggal(m.createdAt)} • {m.width}×{m.height} px
                  </small>
                  {view === 'list' && (
                    <small className="adm-media-meta">
                      {m.uploader}
                      {m.articleTitle ? ` • ${m.articleTitle}` : ''}
                    </small>
                  )}
                  <div className="adm-media-actions">
                    <a className="adm-mbtn" href={`/media/${m.key}`} target="_blank" rel="noopener">
                      <Icon name="eye" />
                      Lihat
                    </a>
                    <a className="adm-mbtn" href={`/media/${m.key}`} download>
                      <Icon name="download" />
                      Unduh
                    </a>
                    <button
                      type="button"
                      className={`adm-mbtn icon${isOpen ? ' on' : ''}`}
                      onClick={() => setOpenId(isOpen ? null : m.id)}
                      aria-label={`Ubah metadata ${title}`}
                      aria-expanded={isOpen}
                    >
                      <Icon name={isOpen ? 'x' : 'more'} />
                    </button>
                  </div>
                  {isOpen && (
                    <div className="adm-media-edit">
                      <input
                        className="adm-input"
                        value={ed.alt}
                        placeholder="Alt text"
                        aria-label="Alt text"
                        onChange={(e) => setEdits((prev) => ({ ...prev, [m.id]: { ...ed, alt: e.target.value } }))}
                      />
                      <input
                        className="adm-input"
                        value={ed.credit}
                        placeholder="Kredit foto"
                        aria-label="Kredit foto"
                        onChange={(e) => setEdits((prev) => ({ ...prev, [m.id]: { ...ed, credit: e.target.value } }))}
                      />
                      {isUpload && (
                        <div className="adm-variants">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img className="v169" src={`/media/${variant(m.key, '16x9')}`} alt={`Crop 16:9 ${m.alt}`} loading="lazy" />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img className="v916" src={`/media/${variant(m.key, '9x16')}`} alt={`Crop 9:16 ${m.alt}`} loading="lazy" />
                          <small>
                            Crop 16:9 &amp; 9:16
                            {m.articleTitle ? (
                              <>
                                <br />
                                {m.articleTitle}
                              </>
                            ) : null}
                          </small>
                        </div>
                      )}
                      <div className="adm-media-edit-foot">
                        <button className="adm-btn soft sm" type="button" onClick={() => simpanMeta(m)} disabled={busy || !edits[m.id]}>
                          Simpan
                        </button>
                        {canDelete && (
                          <button className="adm-btn danger sm" type="button" onClick={() => hapus(m)} disabled={busy}>
                            <Icon name="trash" />
                            Hapus
                          </button>
                        )}
                        <span className="adm-meta-path">/media/{m.key}</span>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="adm-lib-foot">
          <small>
            Menampilkan {from}–{to} dari {filtered.length} media
          </small>
          {pages > 1 && (
            <div className="adm-pager">
              <button type="button" onClick={() => setPage(cur - 1)} disabled={cur === 1} aria-label="Halaman sebelumnya">
                ‹
              </button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" className={n === cur ? 'on' : undefined} onClick={() => setPage(n)}>
                  {n}
                </button>
              ))}
              <button type="button" onClick={() => setPage(cur + 1)} disabled={cur === pages} aria-label="Halaman berikutnya">
                ›
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
