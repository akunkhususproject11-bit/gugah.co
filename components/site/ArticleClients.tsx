'use client';

import { useEffect, useState } from 'react';

/** Mencatat satu kunjungan artikel (POST /api/views) untuk Terpopuler 7 hari. */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const t = setTimeout(() => {
      fetch('/api/views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
        keepalive: true,
      }).catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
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

  const idx = FONT_OPTIONS.findIndex((o) => o.key === size);
  return (
    <div className="art-font" role="group" aria-label="Ukuran teks artikel">
      <span className="af-small" aria-hidden="true">
        A
      </span>
      <input
        type="range"
        min={0}
        max={FONT_OPTIONS.length - 1}
        step={1}
        value={idx < 0 ? 1 : idx}
        aria-label="Geser untuk mengubah ukuran teks"
        aria-valuetext={FONT_OPTIONS[idx < 0 ? 1 : idx].label}
        onChange={(e) => change(FONT_OPTIONS[Number(e.target.value)]?.key ?? 'md')}
      />
      <span className="af-large" aria-hidden="true">
        A
      </span>
      <span className="af-label">{FONT_OPTIONS[idx < 0 ? 1 : idx].label}</span>
    </div>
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
      </div>
      {credit && <p className="art-credit">Foto: {credit}</p>}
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

/** Tombol bagikan artikel: salin link, WhatsApp, Facebook, X. */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState('Salin link');
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied('Link tersalin');
    } catch {
      setCopied('Salin manual dari address bar');
    }
  };
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return (
    <div className="art-share">
      <button className="v-btn" type="button" onClick={share}>
        {copied}
      </button>
      <a className="v-btn ghost" href={`https://wa.me/?text=${t}%20${u}`} target="_blank" rel="noopener">
        WhatsApp
      </a>
      <a className="v-btn ghost" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener">
        Facebook
      </a>
      <a className="v-btn ghost" href={`https://twitter.com/intent/tweet?url=${u}&text=${t}`} target="_blank" rel="noopener">
        X
      </a>
    </div>
  );
}
