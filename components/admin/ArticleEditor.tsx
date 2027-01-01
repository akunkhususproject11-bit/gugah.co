'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ArticleStatus, Role } from '@/lib/types';
import { STATUS_LABEL } from '@/lib/rbac';
import { formatTanggalWaktu, wibDateInput } from '@/lib/format';
import { AdminPopup, type AdminNotice } from './AdminPopup';

export type EditorArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: ArticleStatus;
  categoryId: string | null;
  coverMediaId: string | null;
  publishedAt: string | null;
  updatedAt: string;
  authorId: string;
  authorName: string;
  editorName: string | null;
  tags: string[];
};

export type EditorRevision = {
  id: string;
  note: string;
  userName: string;
  createdAt: string;
  status: string;
};

type Props = {
  article: EditorArticle | null;
  revisions: EditorRevision[];
  categories: { id: string; name: string }[];
  media: { id: string; key: string; alt: string; credit: string }[];
  role: Role;
  userId: string;
};

function toIsoWib(v: string): string | null {
  if (!v) return null;
  const d = new Date(`${v}:00+07:00`);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function ArticleEditor({ article, revisions, categories, media, role, userId }: Props) {
  const router = useRouter();
  const isEditorRole = role === 'master_admin' || role === 'editor';
  const isAdminRole = role === 'master_admin';

  const [title, setTitle] = useState(article?.title ?? '');
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? '');
  const [body, setBody] = useState(article?.body ?? '');
  const [categoryId, setCategoryId] = useState(article?.categoryId ?? '');
  const [coverMediaId, setCoverMediaId] = useState(article?.coverMediaId ?? '');
  const [tags, setTags] = useState<string[]>(article?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [status, setStatus] = useState<ArticleStatus>(article?.status ?? 'draft');
  const [slug, setSlug] = useState(article?.slug ?? '');
  const [publishedAt, setPublishedAt] = useState(article?.publishedAt ? wibDateInput(article.publishedAt) : '');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<AdminNotice | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string>('');
  const [mediaItems, setMediaItems] = useState(media);
  const [uploading, setUploading] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const mediaInsertRef = useRef<HTMLSelectElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMediaItems(media);
  }, [media]);
  const latest = useRef({ title, excerpt, body, categoryId, coverMediaId, tags, status });
  const dirtyRef = useRef(dirty);
  const busyRef = useRef(busy);

  latest.current = { title, excerpt, body, categoryId, coverMediaId, tags, status };
  dirtyRef.current = dirty;
  busyRef.current = busy;

  // Isi editor hanya sekali di awal (contenteditable tidak dikelola React).
  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = article?.body ?? '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canEdit =
    !article || isEditorRole || (article.authorId === userId && (article.status === 'draft' || article.status === 'review'));

  const payload = () => ({
    title,
    excerpt,
    body,
    categoryId: categoryId || null,
    coverMediaId: coverMediaId || null,
    tags,
  });

  const exec = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    if (editorRef.current) {
      setBody(editorRef.current.innerHTML);
      setDirty(true);
    }
  };

  const insertLink = () => {
    const url = window.prompt('URL tautan (mulai dengan https:// atau /):');
    if (!url) return;
    if (!/^(https?:\/\/|\/)/i.test(url.trim())) {
      setMsg({ type: 'err', title: 'Tautan tidak valid', message: 'URL harus diawali https:// atau /.' });
      return;
    }
    exec('createLink', url.trim());
  };

  const insertImageObj = (m: { key: string; alt: string }) => {
    exec('insertHTML', `<img src="/media/${m.key}" alt="${(m.alt || '').replace(/"/g, '&quot;')}">`);
  };

  const insertImage = (mediaId: string) => {
    const m = mediaItems.find((x) => x.id === mediaId);
    if (!m) return;
    insertImageObj(m);
  };

  const uploadImage = async (f: File | undefined) => {
    if (!f || !canEdit) return;
    setMsg(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      setMsg({ type: 'err', title: 'Format gambar salah', message: 'Format harus JPG, PNG, atau WebP.' });
      return;
    }
    if (f.size <= 0 || f.size > 8 * 1024 * 1024) {
      setMsg({ type: 'err', title: 'Ukuran gambar terlalu besar', message: 'Ukuran gambar maksimal 8 MB.' });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set('file', f);
      fd.set('alt', f.name.replace(/\.[^.]+$/, ''));
      if (article) fd.set('articleId', article.id);
      const res = await fetch('/api/admin/media', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal mengunggah gambar', message: data.error || 'Gagal mengunggah gambar.' });
        return;
      }
      const m = data.media as { id: string; key: string; alt: string; credit: string };
      setMediaItems((prev) => [{ id: m.id, key: m.key, alt: m.alt, credit: m.credit }, ...prev]);
      insertImageObj(m);
      setDirty(true);
      setMsg({ type: 'ok', title: 'Gambar diunggah', message: 'Gambar sudah disisipkan ke isi berita.' });
    } catch {
      setMsg({ type: 'err', title: 'Koneksi gagal', message: 'Tidak dapat menghubungi server. Periksa koneksi Anda, lalu coba lagi.' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addTag = () => {
    const parts = tagInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (!parts.length) return;
    setTags((prev) => Array.from(new Set([...prev, ...parts])).slice(0, 12));
    setTagInput('');
    setDirty(true);
  };

  const request = async (method: string, url: string, data?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: data ? { 'Content-Type': 'application/json' } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, data: json };
  };

  const saveFields = async (action: string) => {
    setMsg(null);
    if (title.trim().length < 3) {
      setMsg({ type: 'err', title: 'Judul terlalu pendek', message: 'Judul minimal 3 karakter.' });
      return;
    }
    setBusy(true);
    try {
      if (!article) {
        const { ok, data } = await request('POST', '/api/admin/articles', payload());
        if (!ok) {
          setMsg({ type: 'err', title: 'Gagal menyimpan', message: data.error || 'Gagal menyimpan.' });
          return;
        }
        setDirty(false);
        setMsg({ type: 'ok', title: 'Artikel dibuat', message: 'Draf baru tersimpan. Halaman edit akan dibuka.' });
        window.setTimeout(() => {
          router.replace(`/admin/artikel/${data.id}`);
          router.refresh();
        }, 1100);
        return;
      }
      const data: Record<string, unknown> = { ...payload(), action, note };
      if (action === 'schedule') {
        const iso = toIsoWib(publishedAt);
        if (!iso) {
          setMsg({ type: 'err', title: 'Jadwal belum diisi', message: 'Isi waktu terbit terjadwal terlebih dahulu.' });
          return;
        }
        data.publishedAt = iso;
      }
      const res = await request('PATCH', `/api/admin/articles/${article.id}`, data);
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal menyimpan', message: res.data.error || 'Gagal menyimpan.' });
        return;
      }
      const a = res.data.article;
      if (a?.status) setStatus(a.status);
      if (a?.slug) setSlug(a.slug);
      if (a?.publishedAt) setPublishedAt(wibDateInput(a.publishedAt));
      setDirty(false);
      setNote('');
      setSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      const hasil = hasilAksi(action);
      setMsg({ type: 'ok', title: hasil.title, message: hasil.message });
      router.refresh();
    } catch {
      setMsg({ type: 'err', title: 'Koneksi gagal', message: 'Tidak dapat menghubungi server. Periksa koneksi Anda, lalu coba lagi.' });
    } finally {
      setBusy(false);
    }
  };

  const hapus = async () => {
    if (!article) return;
    if (!window.confirm('Hapus permanen artikel ini? Tindakan ini tidak dapat dibatalkan.')) return;
    setBusy(true);
    try {
      const res = await request('DELETE', `/api/admin/articles/${article.id}`);
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal menghapus', message: res.data.error || 'Gagal menghapus.' });
        return;
      }
      router.push(`/admin/artikel?pesan=${encodeURIComponent('Artikel sudah dihapus permanen.')}&tipe=ok`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const pulihkan = async (revisionId: string) => {
    if (!article) return;
    if (!window.confirm('Pulihkan isi artikel dari revisi ini? Isi saat ini akan diganti.')) return;
    setBusy(true);
    try {
      const res = await request('PATCH', `/api/admin/articles/${article.id}`, { action: 'restore', revisionId });
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal memulihkan revisi', message: res.data.error || 'Gagal memulihkan revisi.' });
        return;
      }
      setMsg({ type: 'ok', title: 'Revisi dipulihkan', message: 'Isi artikel sudah dikembalikan ke revisi ini.' });
      window.setTimeout(() => window.location.reload(), 1100);
    } finally {
      setBusy(false);
    }
  };

  // Autosave untuk draf/review yang boleh diedit.
  useEffect(() => {
    const t = setInterval(async () => {
      const a = article;
      if (!a || !dirtyRef.current || busyRef.current) return;
      const st = latest.current.status;
      if (st !== 'draft' && st !== 'review') return;
      if (latest.current.title.trim().length < 3) return;
      if (!canEdit) return;
      try {
        const res = await fetch(`/api/admin/articles/${a.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...latest.current, categoryId: latest.current.categoryId || null, coverMediaId: latest.current.coverMediaId || null, action: '', autosave: true }),
        });
        if (res.ok) {
          dirtyRef.current = false;
          setDirty(false);
          setSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
        }
      } catch {
        /* coba lagi di siklus berikutnya */
      }
    }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article?.id, canEdit]);

  const cover = useMemo(() => mediaItems.find((m) => m.id === coverMediaId), [mediaItems, coverMediaId]);
  const wordCount = useMemo(() => body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length, [body]);

  return (
    <>
      <div className="adm-toolbar">
        <div className="grow">
          <h1 className="adm-h1">{article ? 'Edit Artikel' : 'Tulis Artikel Baru'}</h1>
          <p className="adm-sub" style={{ marginBottom: 0 }}>
            {article ? (
              <>
                Penulis: {article.authorName}
                {article.editorName ? ` · Editor: ${article.editorName}` : ''} · Diperbarui{' '}
                {formatTanggalWaktu(article.updatedAt)}
                {slug ? ` · /berita/${slug}` : ''}
              </>
            ) : (
              'Artikel baru selalu tersimpan sebagai draf terlebih dahulu.'
            )}
          </p>
        </div>
        <span className={`adm-badge st-${status}`}>{STATUS_LABEL[status]}</span>
      </div>

      <AdminPopup notice={msg} onClose={() => setMsg(null)} />

      <div className="adm-editor-layout">
        <div>
          <div className="adm-card">
            <div className="adm-field">
              <label htmlFor="art-title">Judul</label>
              <input
                id="art-title"
                className="adm-input"
                style={{ fontSize: 18, fontWeight: 700 }}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                disabled={!canEdit}
                maxLength={200}
                placeholder="Tulis judul berita…"
              />
            </div>
            <div className="adm-field">
              <label htmlFor="art-excerpt">Ringkasan (tampil di kartu beranda & pencarian)</label>
              <textarea
                id="art-excerpt"
                className="adm-textarea"
                style={{ minHeight: 70 }}
                value={excerpt}
                onChange={(e) => {
                  setExcerpt(e.target.value);
                  setDirty(true);
                }}
                onInput={(e) => {
                  (e.target as HTMLTextAreaElement).style.height = 'auto';
                  (e.target as HTMLTextAreaElement).style.height = `${(e.target as HTMLTextAreaElement).scrollHeight}px`;
                }}
                maxLength={400}
                disabled={!canEdit}
                placeholder="Satu-dua kalimat ringkasan…"
              />
            </div>

            <div className="adm-field">
              <span className="label adm-label">Isi berita</span>
              <div className="adm-rte">
                <div className="adm-rte-bar">
                  <button type="button" onClick={() => exec('bold')} title="Tebal">
                    B
                  </button>
                  <button type="button" onClick={() => exec('italic')} title="Miring">
                    <em>I</em>
                  </button>
                  <button type="button" onClick={() => exec('formatBlock', '<h2>')} title="Subjudul">
                    H2
                  </button>
                  <button type="button" onClick={() => exec('formatBlock', '<h3>')} title="Subjudul kecil">
                    H3
                  </button>
                  <button type="button" onClick={() => exec('formatBlock', '<p>')} title="Paragraf">
                    ¶
                  </button>
                  <button type="button" onClick={() => exec('formatBlock', '<blockquote>')} title="Kutipan">
                    ❝
                  </button>
                  <button type="button" onClick={() => exec('insertUnorderedList')} title="Daftar poin">
                    • Daftar
                  </button>
                  <button type="button" onClick={() => exec('insertOrderedList')} title="Daftar bernomor">
                    1. Daftar
                  </button>
                  <button type="button" onClick={insertLink} title="Tautan">
                    Tautan
                  </button>
                  <button type="button" onClick={() => exec('unlink')} title="Hapus tautan">
                    Lepas tautan
                  </button>
                  <button type="button" onClick={() => exec('removeFormat')} title="Hapus format">
                    Bersihkan
                  </button>
                  <button type="button" onClick={() => exec('undo')} title="Urung">
                    ↶
                  </button>
                  <button type="button" onClick={() => exec('redo')} title="Ulangi">
                    ↷
                  </button>
                  <select
                    ref={mediaInsertRef}
                    aria-label="Sisipkan gambar dari media library"
                    defaultValue=""
                    onChange={(e) => {
                      insertImage(e.target.value);
                      e.target.value = '';
                    }}
                    disabled={!canEdit}
                  >
                    <option value="">+ Gambar…</option>
                    {mediaItems.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.alt || m.key}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={!canEdit || uploading} title="Unggah gambar dari perangkat">
                    {uploading ? 'Mengunggah…' : '+ Unggah Gambar'}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    aria-label="Unggah gambar dari perangkat"
                    onChange={(e) => uploadImage(e.target.files?.[0])}
                  />
                </div>
                <div
                  ref={editorRef}
                  className="adm-rte-area art-body"
                  contentEditable={canEdit}
                  suppressContentEditableWarning
                  onInput={(e) => {
                    setBody((e.currentTarget as HTMLElement).innerHTML);
                    setDirty(true);
                  }}
                />
                <div className="adm-rte-foot">
                  <span>
                    {wordCount} kata · ±{Math.max(1, Math.ceil(wordCount / 200))} min baca
                  </span>
                  <span>
                    {busy ? 'Menyimpan…' : dirty ? 'Ada perubahan belum disimpan' : savedAt ? `Tersimpan ${savedAt}` : 'Tersimpan'}
                  </span>
                </div>
              </div>
            </div>

            <div className="adm-actions">
              {canEdit && (
                <button className="adm-btn" type="button" onClick={() => saveFields('')} disabled={busy}>
                  {article ? 'Simpan Perubahan' : 'Simpan Draf'}
                </button>
              )}
              {canEdit && status === 'draft' && (
                <button className="adm-btn soft" type="button" onClick={() => saveFields('submit')} disabled={busy}>
                  Ajukan Review
                </button>
              )}
              {isEditorRole && status === 'review' && (
                <button className="adm-btn ghost" type="button" onClick={() => saveFields('return')} disabled={busy}>
                  Kembalikan ke Draf
                </button>
              )}
              {isEditorRole && ['review', 'scheduled', 'archived'].includes(status) && (
                <button className="adm-btn" type="button" onClick={() => saveFields('publish')} disabled={busy}>
                  Terbitkan
                </button>
              )}
              {isEditorRole && ['review', 'scheduled'].includes(status) && (
                <button className="adm-btn soft" type="button" onClick={() => saveFields('schedule')} disabled={busy}>
                  Jadwalkan Terbit
                </button>
              )}
              {isEditorRole && ['published', 'scheduled', 'archived'].includes(status) && (
                <button className="adm-btn soft" type="button" onClick={() => saveFields('correct')} disabled={busy}>
                  Simpan Koreksi
                </button>
              )}
              {isEditorRole && ['published', 'scheduled'].includes(status) && (
                <button className="adm-btn ghost" type="button" onClick={() => saveFields('archive')} disabled={busy}>
                  Arsipkan
                </button>
              )}
              <button className="adm-btn ghost" type="button" onClick={() => setPreview((p) => !p)}>
                {preview ? 'Tutup Pratinjau' : 'Pratinjau'}
              </button>
              {isAdminRole && article && (
                <button className="adm-btn danger" type="button" onClick={hapus} disabled={busy}>
                  Hapus Permanen
                </button>
              )}
            </div>
          </div>

          {preview && (
            <div className="adm-preview">
              <span className="adm-muted">Pratinjau tampilan publik</span>
              <h1>{title || '(Tanpa judul)'}</h1>
              <p className="meta" style={{ color: '#5b6775', fontSize: 13 }}>
                {excerpt}
              </p>
              <div className="art-body" dangerouslySetInnerHTML={{ __html: body }} />
            </div>
          )}
        </div>

        <div>
          <div className="adm-card">
            <h2>Publikasi</h2>
            <div className="adm-field">
              <label htmlFor="art-cat">Kategori</label>
              <select id="art-cat" className="adm-select" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setDirty(true); }} disabled={!canEdit}>
                <option value="">— Pilih kategori —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {isEditorRole && ['review', 'scheduled'].includes(status) && (
              <div className="adm-field">
                <label htmlFor="art-date">Waktu terbit terjadwal (WIB)</label>
                <input id="art-date" className="adm-input" type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} />
              </div>
            )}
            {isEditorRole && (
              <div className="adm-field">
                <label htmlFor="art-note">Catatan (revisi / koreksi)</label>
                <input id="art-note" className="adm-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="mis. Koreksi nama jabatan" />
              </div>
            )}
            <p className="adm-muted" style={{ marginBottom: 0 }}>
              Terbit: {article?.publishedAt ? formatTanggalWaktu(article.publishedAt) : '-'}
            </p>
          </div>

          <div className="adm-card">
            <h2>Foto sampul</h2>
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="adm-cover" src={`/media/${cover.key}`} alt={cover.alt} />
            ) : (
              <div className="adm-cover" style={{ display: 'grid', placeItems: 'center', color: '#6a7785' }}>
                Belum ada sampul
              </div>
            )}
            <div className="adm-field" style={{ marginTop: 10 }}>
              <label htmlFor="art-cover">Pilih dari media library</label>
              <select id="art-cover" className="adm-select" value={coverMediaId} onChange={(e) => { setCoverMediaId(e.target.value); setDirty(true); }} disabled={!canEdit}>
                <option value="">— Tanpa sampul —</option>
                {mediaItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.alt || m.key}
                  </option>
                ))}
              </select>
              <small>
                <a href="/admin/media" target="_blank">
                  Unggah foto baru di Media Library ↗
                </a>
              </small>
            </div>
          </div>

          <div className="adm-card">
            <h2>Tag</h2>
            {role === 'kontributor' && <p className="adm-muted">Kontributor hanya dapat memakai tag yang sudah disetujui editor.</p>}
            {role === 'penulis' && <p className="adm-muted">Tag baru yang Anda tambahkan berstatus usulan dan menunggu persetujuan editor.</p>}
            <div className="adm-taglist">
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  title="Hapus tag"
                  onClick={() => {
                    setTags((prev) => prev.filter((x) => x !== t));
                    setDirty(true);
                  }}
                  disabled={!canEdit}
                >
                  {t} ×
                </button>
              ))}
            </div>
            <div className="adm-row" style={{ marginTop: 10 }}>
              <div className="adm-field" style={{ marginBottom: 0 }}>
                <input
                  className="adm-input"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="Tambah tag, pisahkan dengan koma"
                  disabled={!canEdit}
                />
              </div>
              <button className="adm-btn ghost sm" type="button" onClick={addTag} disabled={!canEdit}>
                Tambah
              </button>
            </div>
          </div>

          <div className="adm-card">
            <h2>Riwayat Revisi</h2>
            {revisions.length === 0 && <p className="adm-muted">Belum ada revisi.</p>}
            {revisions.map((r) => (
              <div className="adm-rev" key={r.id}>
                <b>{r.note || 'Simpan perubahan'}</b>
                <small>
                  {r.userName} · {formatTanggalWaktu(r.createdAt)} · {STATUS_LABEL[r.status as ArticleStatus] ?? r.status}
                </small>
                {isEditorRole && (
                  <button className="adm-btn ghost sm" type="button" onClick={() => pulihkan(r.id)} disabled={busy} style={{ marginTop: 6 }}>
                    Pulihkan isi ini
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function hasilAksi(action: string): { title: string; message: string } {
  switch (action) {
    case 'publish':
      return { title: 'Artikel diterbitkan', message: 'Artikel sekarang tayang di situs.' };
    case 'schedule':
      return { title: 'Artikel dijadwalkan', message: 'Artikel akan terbit otomatis sesuai jadwal.' };
    case 'archive':
      return { title: 'Artikel diarsipkan', message: 'Artikel dipindah ke arsip dan tidak tampil di situs.' };
    case 'submit':
      return { title: 'Diajukan untuk review', message: 'Artikel dikirim ke editor untuk ditinjau.' };
    case 'return':
      return { title: 'Dikembalikan ke draf', message: 'Artikel dikembalikan ke draf untuk diperbaiki.' };
    case 'correct':
      return { title: 'Koreksi disimpan', message: 'Koreksi sudah tersimpan di artikel.' };
    default:
      return { title: 'Perubahan disimpan', message: 'Perubahan artikel sudah tersimpan.' };
  }
}

function labelAksi(action: string, status?: string): string {
  switch (action) {
    case 'submit':
      return 'diajukan untuk review';
    case 'return':
      return 'dikembalikan ke draf';
    case 'publish':
      return 'artikel diterbitkan';
    case 'schedule':
      return 'artikel dijadwalkan terbit';
    case 'archive':
      return 'artikel diarsipkan';
    case 'correct':
      return 'koreksi disimpan';
    case 'restore':
      return 'revisi dipulihkan';
    default:
      return status ? STATUS_LABEL[status as ArticleStatus] ?? action : action;
  }
}
