'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

// Detak pembaca dikirim tiap 25 detik. Pembaca dianggap online bila aktif dalam 90 detik terakhir.
const HEARTBEAT_MS = 25000;
const VISITOR_KEY = 'gugah_vid';

function getVisitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_KEY);
    if (saved && /^[A-Za-z0-9_-]{8,64}$/.test(saved)) return saved;
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    // Penyimpanan browser diblokir: pakai ID sementara per halaman.
    return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

type Counts = { online: number; articleOnline: number };

async function sendHeartbeat(slug: string | null, page: string): Promise<Counts | null> {
  try {
    const res = await fetch('/api/readers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: getVisitorId(), slug: slug ?? undefined, page }),
      keepalive: true,
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data || typeof data.online !== 'number') return null;
    return {
      online: data.online,
      articleOnline: typeof data.articleOnline === 'number' ? data.articleOnline : 0,
    };
  } catch {
    return null;
  }
}

/** Kirim detak berkala selama tab terlihat. */
function usePresence(slug: string | null, page: string, enabled: boolean): Counts | null {
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;

    const beat = async () => {
      if (stopped || document.visibilityState === 'hidden') return;
      const next = await sendHeartbeat(slug, page);
      if (!stopped && next) setCounts(next);
    };

    beat();
    const timer = window.setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [slug, page, enabled]);

  return counts;
}

const fmt = (n: number) => new Intl.NumberFormat('id-ID').format(n);

/** Lencana jumlah pembaca realtime untuk halaman artikel. */
export function LiveReaders({ slug }: { slug: string }) {
  const counts = usePresence(slug, `/berita/${slug}`, true);
  if (!counts) return null;
  return (
    <span
      className="live-readers"
      role="status"
      aria-live="polite"
      title={`${fmt(counts.online)} pembaca online di GUGAH.CO`}
    >
      <i className="live-dot" aria-hidden="true" />
      {counts.articleOnline > 0 ? `${fmt(counts.articleOnline)} pembaca` : 'Baru dibaca'}
    </span>
  );
}

/**
 * Penghitung pembaca untuk halaman non-artikel (beranda, kategori, indeks, dll.).
 * Halaman artikel sudah mengirim detak lewat LiveReaders.
 */
export function PresenceHeartbeat() {
  const pathname = usePathname() || '/';
  const article = /^\/berita\/([^/?#]+)/.exec(pathname);
  const slug = article ? article[1] : null;
  usePresence(slug, pathname, !slug);
  return null;
}
