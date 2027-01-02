'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';

export type LiveArticleItem = { id: string; slug: string; title: string; online: number };

type Props = { initial: LiveArticleItem[]; liveReady: boolean };

const fmt = (n: number) => new Intl.NumberFormat('id-ID').format(n);

/** Daftar artikel yang sedang dibaca sekarang. Memperbarui angka tiap 20 detik. */
export function LiveArticlesCard({ initial, liveReady }: Props) {
  const [items, setItems] = useState<LiveArticleItem[]>(initial);

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/admin/analytics/live', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { articles?: unknown };
        if (stopped || !Array.isArray(data.articles)) return;
        const next: LiveArticleItem[] = [];
        for (const raw of data.articles as Record<string, unknown>[]) {
          if (!raw || typeof raw.slug !== 'string' || typeof raw.title !== 'string') continue;
          next.push({
            id: String(raw.id ?? raw.articleId ?? raw.article_id ?? raw.slug),
            slug: raw.slug,
            title: raw.title,
            online: Number(raw.online) || 0,
          });
        }
        setItems(next);
      } catch {
        /* coba lagi di putaran berikutnya */
      }
    };
    const timer = window.setInterval(load, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const max = Math.max(1, ...items.map((it) => it.online));
  const total = items.reduce((sum, it) => sum + it.online, 0);

  return (
    <section className="anx-card anx-livecard">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="eye" />
          Artikel yang Sedang Dibaca
        </h2>
        <span className="anx-live">
          <i aria-hidden="true" />
          LIVE
        </span>
      </div>

      {!liveReady ? (
        <p className="anx-empty">
          Data realtime belum aktif. Jalankan <code>supabase-analytics.sql</code> di Supabase SQL Editor.
        </p>
      ) : items.length === 0 || total <= 0 ? (
        <p className="anx-empty">Belum ada artikel yang sedang dibaca saat ini.</p>
      ) : (
        <ol className="anx-live-list">
          {items.map((it, i) => (
            <li key={it.id}>
              <span className={`anx-rank${i < 3 ? ' hot' : ''}`}>{i + 1}</span>
              <div className="grow">
                <a className="anx-top-title" href={`/berita/${it.slug}`} target="_blank" rel="noopener">
                  {it.title}
                </a>
                <div className="anx-bar" aria-hidden="true">
                  <i style={{ width: `${Math.max(4, (it.online / max) * 100)}%` }} />
                </div>
              </div>
              <b className="anx-live-count">
                <span className="anx-pulse" aria-hidden="true" />
                {fmt(it.online)} pembaca
              </b>
            </li>
          ))}
        </ol>
      )}
      <p className="anx-note">Pembaca dihitung online bila aktif dalam 90 detik terakhir. Total {fmt(total)} pembaca di artikel.</p>
    </section>
  );
}
