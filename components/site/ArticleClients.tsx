'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { formatTanggalBerita } from '@/lib/format';

/**
 * Mencatat satu kunjungan artikel (POST /api/views) untuk Terpopuler 7 hari,
 * sekaligus waktu baca aktif (tab terlihat) untuk halaman Analisis CMS.
 */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    let active = true;
    let visibleSeconds = 0;
    let lastTick = Date.now();
    let sentSession = false;

    const tick = () => {
      const now = Date.now();
      if (document.visibilityState === 'visible') {
        visibleSeconds += Math.min(5, Math.max(0, (now - lastTick) / 1000));
      }
      lastTick = now;
    };

    const flushRead = () => {
      const sec = Math.floor(visibleSeconds);
      if (sec < 1) return;
      visibleSeconds -= sec;
      const first = !sentSession;
      sentSession = true;
      fetch('/api/views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, seconds: sec, first, view: false }),
        keepalive: true,
      }).catch(() => {});
    };

    const viewTimer = setTimeout(() => {
      if (!active) return;
      fetch('/api/views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
        keepalive: true,
      }).catch(() => {});
    }, 1200);

    const timer = window.setInterval(() => {
      tick();
      if (visibleSeconds >= 60) flushRead();
    }, 1000);

    const onVisibility = () => {
      tick();
      if (document.visibilityState === 'hidden') flushRead();
    };
    const onPageHide = () => {
      tick();
      flushRead();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      active = false;
      tick();
      flushRead();
      window.clearInterval(timer);
      window.clearTimeout(viewTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [slug]);
  return null;
}

type FontSize = 'sm' | 'md' | 'lg';
const FONT_OPTIONS: { key: FontSize; label: string }[] = [
  { key: 'sm', label: 'Kecil' },
  { key: 'md', label: 'Sedang' },
  { key: 'lg', label: 'Besar' },
];

/** Pilihan ukuran teks artikel (kecil, sedang, besar); disimpan di browser. */
export function FontSizeControl() {
  const [size, setSize] = useState<FontSize>('md');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('artFont');
      if (saved === 'sm' || saved === 'md' || saved === 'lg') {
        setSize(saved);
        document.documentElement.dataset.font = saved;
      } else {
        document.documentElement.dataset.font = 'md';
      }
    } catch {
      /* abaikan */
    }
  }, []);

  const change = (next: FontSize) => {
    setSize(next);
    document.documentElement.dataset.font = next;
    try {
      localStorage.setItem('artFont', next);
    } catch {
      /* abaikan */
    }
  };

  return (
    <div className="art-font" role="group" aria-label="Ukuran teks artikel">
      {FONT_OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          className={`af-btn af-${o.key}${size === o.key ? ' on' : ''}`}
          aria-pressed={size === o.key}
          aria-label={`Ukuran teks ${o.label}`}
          title={o.label}
          onClick={() => change(o.key)}
        >
          A
        </button>
      ))}
    </div>
  );
}

/** Tombol "Suka" artikel: butuh login Google; klik untuk suka / batal suka. */
export function LikeButton({ slug, initialCount, initialLiked }: { slug: string; initialCount: number; initialLiked: boolean }) {
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(initialLiked);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/likes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
      });
      if (res.status === 401) {
        window.location.href = `/api/auth/google?next=${encodeURIComponent(`/berita/${slug}`)}`;
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.count === 'number') {
        setCount(data.count);
        setLiked(Boolean(data.liked));
      }
    } catch {
      /* abaikan */
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className={`art-like${liked ? ' on' : ''}`} type="button" onClick={toggle} disabled={busy} aria-pressed={liked}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M2 20h3V9H2v11Zm19.5-9.5c0-.83-.67-1.5-1.5-1.5h-5.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 2 7.59 8.59C7.22 8.95 7 9.45 7 10v8c0 1.1.9 2 2 2h7.5c.83 0 1.54-.5 1.84-1.22l2.11-5.03c.07-.17.11-.36.11-.55v-1.7Z" />
      </svg>
      <span>Suka</span>
      {count > 0 && <b>{count}</b>}
    </button>
  );
}

/** Gambar utama artikel: klik untuk memperbesar (lightbox). */
export function ArticleCover({ src, alt, credit }: { src: string; alt: string; credit?: string | null }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <div className="art-cover">
        <img
          src={src}
          alt={alt}
          fetchPriority="high"
          decoding="async"
          role="button"
          tabIndex={0}
          aria-label="Perbesar gambar"
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen(true);
            }
          }}
        />
        {credit && <p className="art-credit">Foto: {credit}</p>}
      </div>
      {open && (
        <div className="art-lightbox" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="Perbesar gambar">
          <button type="button" className="art-lightbox-close" onClick={() => setOpen(false)} aria-label="Tutup">
            ×
          </button>
          <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}
/** Tombol WhatsApp Pengaduan yang melayang di kanan bawah layar. */
export function FloatingWA() {
  return (
    <a
      className="wa-float"
      href="https://wa.me/628788810980?text=Halo%20GUGAH.CO%2C%20saya%20ingin%20menyampaikan%20pengaduan."
      target="_blank"
      rel="noopener"
      aria-label="Pengaduan via WhatsApp"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
      </svg>
      <span>Pengaduan</span>
    </a>
  );
}

/** Tombol bagikan artikel: hanya logo media sosial (WhatsApp, Facebook, X, Telegram). */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return (
    <div className="art-share art-share-icons" aria-label="Bagikan artikel">
      <a className="share-ic wa" href={`https://wa.me/?text=${t}%20${u}`} target="_blank" rel="noopener" aria-label="Bagikan ke WhatsApp" title="WhatsApp">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
        </svg>
      </a>
      <a className="share-ic fb" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener" aria-label="Bagikan ke Facebook" title="Facebook">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047v-2.66c0-3.025 1.792-4.697 4.533-4.697 1.313 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
        </svg>
      </a>
      <a className="share-ic x" href={`https://twitter.com/intent/tweet?url=${u}&text=${t}`} target="_blank" rel="noopener" aria-label="Bagikan ke X" title="X">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z" />
        </svg>
      </a>
      <a className="share-ic tg" href={`https://t.me/share/url?url=${u}&text=${t}`} target="_blank" rel="noopener" aria-label="Bagikan ke Telegram" title="Telegram">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0Zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635Z" />
        </svg>
      </a>
    </div>
  );
}

export type CommentItem = { id: string; body: string; createdAt: string; author: { name: string } };

/** Kolom komentar: pembaca masuk dengan Google (otomatis jadi kontributor) lalu menulis komentar. */
export function Comments({ slug, user, initial }: { slug: string; user: { name: string; email: string } | null; initial: CommentItem[] }) {
  const [items, setItems] = useState<CommentItem[]>(initial);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loginHref = `/api/auth/google?next=${encodeURIComponent(`/berita/${slug}#komentar`)}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (body.length < 2) {
      setError('Komentar minimal 2 karakter.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Komentar gagal dikirim.');
        return;
      }
      setItems((prev) => [...prev, data.comment as CommentItem]);
      setText('');
    } catch {
      setError('Komentar gagal dikirim.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="komentar" className="comments">
      <h2 className="v-title">Komentar ({items.length})</h2>
      {user ? (
        <form className="comment-form" onSubmit={submit}>
          <p className="comment-as">
            Masuk sebagai <b>{user.name}</b>
          </p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder="Tulis komentar..." aria-label="Tulis komentar" />
          {error && <p className="comment-err">{error}</p>}
          <button className="v-btn" type="submit" disabled={busy}>
            {busy ? 'Mengirim...' : 'Kirim Komentar'}
          </button>
        </form>
      ) : (
        <div className="comment-login">
          <p>Masuk dengan akun Google untuk berkomentar. Akun Anda otomatis menjadi kontributor.</p>
          <a className="v-btn comment-google" href={loginHref}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3a7.2 7.2 0 0 1-10.72-3.78H1.36v3.09A12 12 0 0 0 12 24Z" />
              <path fill="#FBBC05" d="M5.34 14.31a7.2 7.2 0 0 1 0-4.62V6.6H1.36a12 12 0 0 0 0 10.8l3.98-3.09Z" />
              <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.36 6.6l3.98 3.09A7.2 7.2 0 0 1 12 4.75Z" />
            </svg>
            Masuk dengan Google
          </a>
        </div>
      )}
      {items.length > 0 ? (
        <ul className="comment-list">
          {items.map((c) => (
            <li key={c.id}>
              <div className="comment-head">
                <b>{c.author.name}</b>
                <small>{formatTanggalBerita(c.createdAt)}</small>
              </div>
              <p>{c.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="v-empty">Belum ada komentar.</p>
      )}
    </section>
  );
}
