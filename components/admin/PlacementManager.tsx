'use client';

import { useMemo, useState, type FormEvent } from 'react';
import type { ArticleStatus } from '@/lib/types';
import { STATUS_LABEL, TYPE_LABEL } from '@/lib/rbac';
import { formatTanggalWaktu } from '@/lib/format';
import { Icon, type IconName } from './Icon';
import { AdminPopup, type AdminNotice } from './AdminPopup';

export type PlacementItem = {
  id: string;
  type: string;
  position: number;
  startsAt: string | null;
  endsAt: string | null;
  articleId: string | null;
  categoryId: string | null;
  articleTitle: string | null;
  articleSlug: string | null;
  articleStatus: string | null;
  categoryName: string | null;
};

export type PlacementArticle = { id: string; title: string; status: ArticleStatus; categoryId: string | null };

type Props = {
  initial: PlacementItem[];
  articles: PlacementArticle[];
  categories: { id: string; name: string }[];
};

const TABS = ['headline', 'breaking', 'recommendation', 'story'] as const;
type Tab = (typeof TABS)[number];

const TAB_ICON: Record<Tab, IconName> = {
  headline: 'star',
  breaking: 'megaphone',
  recommendation: 'thumb',
  story: 'play',
};

function toIso(v: string): string | null {
  if (!v) return null;
  const d = new Date(`${v}:00+07:00`);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function PlacementManager({ initial, articles, categories }: Props) {
  const [items, setItems] = useState<PlacementItem[]>(initial);
  const [tab, setTab] = useState<Tab>('headline');
  const [articleId, setArticleId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<AdminNotice | null>(null);

  const load = async () => {
    const res = await fetch('/api/admin/placements');
    if (!res.ok) return;
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.items)) {
      setItems(
        data.items.map((p: any) => ({
          id: p.id,
          type: p.type,
          position: p.position,
          startsAt: p.startsAt,
          endsAt: p.endsAt,
          articleId: p.articleId,
          categoryId: p.categoryId,
          articleTitle: p.article?.title ?? null,
          articleSlug: p.article?.slug ?? null,
          articleStatus: p.article?.status ?? null,
          categoryName: p.category?.name ?? null,
        }))
      );
    }
  };

  const list = useMemo(
    () => items.filter((p) => p.type === tab).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)),
    [items, tab]
  );

  const leadOptions = useMemo(
    () => (categoryId ? articles.filter((a) => a.categoryId === categoryId) : []),
    [articles, categoryId]
  );

  const tambah = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { type: tab, startsAt: toIso(startsAt), endsAt: toIso(endsAt) };
      if (tab === 'story') {
        payload.categoryId = categoryId || null;
        payload.articleId = categoryId && leadId ? leadId : null;
      } else {
        if (!articleId) {
          setMsg({ type: 'err', title: 'Artikel belum dipilih', message: 'Pilih artikel terlebih dahulu.' });
          return;
        }
        payload.articleId = articleId;
      }
      const res = await fetch('/api/admin/placements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', title: 'Gagal menambah', message: data.error || 'Gagal menambah penempatan.' });
        return;
      }
      setArticleId('');
      setLeadId('');
      setCategoryId('');
      setStartsAt('');
      setEndsAt('');
      setMsg({ type: 'ok', title: 'Penempatan ditambahkan', message: `${TYPE_LABEL[tab]} berhasil ditambahkan.` });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const geser = async (p: PlacementItem, dir: -1 | 1) => {
    const idx = list.findIndex((x) => x.id === p.id);
    const other = list[idx + dir];
    if (!other) return;
    setBusy(true);
    try {
      const [r1, r2] = await Promise.all([
        fetch(`/api/admin/placements/${p.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ position: other.position }),
        }),
        fetch(`/api/admin/placements/${other.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ position: p.position }),
        }),
      ]);
      if (!r1.ok || !r2.ok) {
        setMsg({ type: 'err', title: 'Gagal menggeser urutan', message: 'Urutan penempatan tidak berubah. Coba lagi.' });
        return;
      }
      await load();
      setMsg({ type: 'ok', title: 'Urutan diperbarui', message: 'Urutan penempatan sudah disimpan.' });
    } finally {
      setBusy(false);
    }
  };

  const hapus = async (p: PlacementItem) => {
    if (!window.confirm('Hapus penempatan ini dari beranda?')) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/placements/${p.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMsg({ type: 'err', title: 'Gagal menghapus', message: data.error || 'Gagal menghapus.' });
        return;
      }
      await load();
      setMsg({ type: 'ok', title: 'Penempatan dihapus', message: 'Penempatan sudah dihapus dari beranda.' });
    } finally {
      setBusy(false);
    }
  };

  const info = (p: PlacementItem) => {
    if (p.type === 'story') {
      if (!p.categoryId) return { title: 'Sorotan Rekomendasi', sub: 'Menampilkan daftar Rekomendasi di story' };
      return {
        title: p.categoryName ?? 'Kategori',
        sub: p.articleTitle ? `Artikel utama: ${p.articleTitle}` : `Semua berita kategori ${p.categoryName ?? ''}`,
      };
    }
    return {
      title: p.articleTitle ?? '(Artikel dihapus)',
      sub: p.articleStatus ? `Status artikel: ${STATUS_LABEL[p.articleStatus as ArticleStatus] ?? p.articleStatus}` : '',
    };
  };

  const keteranganTab: Record<Tab, string> = {
    headline: 'Headline slider di beranda (maks. 4, urutan diatur di sini).',
    breaking: 'Breaking news berjalan di bawah menu. Atur masa berlaku bila perlu.',
    recommendation: 'Rekomendasi pilihan editor: 3 pertama tampil di beranda, semuanya tampil di story sorotan.',
    story: 'Galeri story di bawah breaking news: per kategori + sorotan Rekomendasi.',
  };

  return (
    <>
      <AdminPopup notice={msg} onClose={() => setMsg(null)} />

      <div className="adm-tabs">
        {TABS.map((t) => (
          <a
            key={t}
            href="#"
            className={tab === t ? 'on' : undefined}
            onClick={(e) => {
              e.preventDefault();
              setTab(t);
              setMsg(null);
            }}
          >
            <Icon name={TAB_ICON[t]} />
            {TYPE_LABEL[t]} ({items.filter((p) => p.type === t).length})
          </a>
        ))}
      </div>

      <section className="adm-card adm-add-card">
        <div className="adm-add-head">
          <span className="adm-add-ico">
            <Icon name="plus" />
          </span>
          <div>
            <h2>Tambah ke {TYPE_LABEL[tab]}</h2>
            <p>{keteranganTab[tab]}</p>
          </div>
        </div>
        <form onSubmit={tambah}>
          <div className="adm-add-row">
            {tab === 'story' ? (
              <>
                <div className="adm-field">
                  <label htmlFor="pl-cat">Kategori story</label>
                  <select
                    id="pl-cat"
                    className="adm-select"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setLeadId('');
                    }}
                  >
                    <option value="">★ Sorotan Rekomendasi</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="adm-field">
                  <label htmlFor="pl-lead">Artikel utama (opsional)</label>
                  <select id="pl-lead" className="adm-select" value={leadId} onChange={(e) => setLeadId(e.target.value)} disabled={!categoryId}>
                    <option value="">— Otomatis (terbaru) —</option>
                    {leadOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <div className="adm-field">
                <label htmlFor="pl-art">Artikel</label>
                <select id="pl-art" className="adm-select" value={articleId} onChange={(e) => setArticleId(e.target.value)}>
                  <option value="">— Pilih artikel terbit/terjadwal —</option>
                  {articles.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({STATUS_LABEL[a.status]})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="adm-field">
              <label htmlFor="pl-start">Mulai berlaku (WIB, opsional)</label>
              <input id="pl-start" className="adm-input" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </div>
            <div className="adm-field">
              <label htmlFor="pl-end">Berakhir (WIB, opsional)</label>
              <input id="pl-end" className="adm-input" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
            <button className="adm-btn adm-add-btn" type="submit" disabled={busy}>
              <Icon name="plus" />
              Tambah
            </button>
          </div>
        </form>
      </section>

      <section className="adm-card adm-list-card">
        <div className="adm-list-head">
          <h2>
            <span className="adm-head-ico">
              <Icon name="list" />
            </span>
            Daftar {TYPE_LABEL[tab]} ({list.length})
          </h2>
        </div>
        {list.length === 0 && <p className="adm-muted">Belum ada penempatan.</p>}
        <div className="adm-list">
          {list.map((p, i) => {
            const x = info(p);
            return (
              <div className="adm-list-item" key={p.id}>
                <span className="adm-rank">#{i + 1}</span>
                <div className="grow">
                  <div className="t">{x.title}</div>
                  <div className="s">
                    {x.sub ? `${x.sub} | ` : ''}
                    Berlaku: {p.startsAt ? formatTanggalWaktu(p.startsAt) : 'sekarang'} — {p.endsAt ? formatTanggalWaktu(p.endsAt) : 'tanpa batas'}
                  </div>
                </div>
                <div className="adm-item-actions">
                  <button className="adm-arrow" type="button" onClick={() => geser(p, -1)} disabled={busy || i === 0} aria-label="Naikkan urutan">
                    <Icon name="arrow-up" />
                  </button>
                  <button className="adm-arrow" type="button" onClick={() => geser(p, 1)} disabled={busy || i === list.length - 1} aria-label="Turunkan urutan">
                    <Icon name="arrow-down" />
                  </button>
                  <button className="adm-btn danger sm" type="button" onClick={() => hapus(p)} disabled={busy}>
                    <Icon name="trash" />
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
