'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { NavCategory } from '@/components/site/SiteNav';

/** Header: logo, pencarian, media sosial, tombol mode gelap. */
export function SiteHeader({ categories = [] }: { categories?: NavCategory[] }) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const green = pathname !== '/';
  const [q, setQ] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [bq, setBq] = useState('');

  // Sama seperti prototipe: menyaring kartu berita di beranda saat mengetik.
  const filter = (val: string) => {
    const query = val.trim().toLowerCase();
    const els = Array.from(document.querySelectorAll<HTMLElement>('.searchable'));
    if (!els.length) return;
    let found = 0;
    els.forEach((el) => {
      const match = (el.textContent || '').toLowerCase().includes(query);
      el.classList.toggle('hide', !match);
      if (match) found++;
    });
    const empty = document.getElementById('empty');
    if (empty) empty.hidden = found > 0;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const query = q.trim();
    router.push(query ? `/cari?q=${encodeURIComponent(query)}` : '/cari');
  };

  const onSubmitBottom = (e: FormEvent) => {
    e.preventDefault();
    const query = bq.trim();
    router.push(query ? `/cari?q=${encodeURIComponent(query)}` : '/cari');
    setMenuOpen(false);
  };

  const toggleTheme = () => {
    const dark = document.body.classList.toggle('dark');
    try {
      localStorage.setItem('dark', dark ? '1' : '');
    } catch {
      /* abaikan */
    }
  };

  // Urutan menu mengikuti SiteNav.
  const bukanUtama = ['opini', 'video', 'daerah'];
  const utama = categories.filter((c) => !bukanUtama.includes(c.slug));
  const daerah = categories.find((c) => c.slug === 'daerah');
  const opini = categories.find((c) => c.slug === 'opini');
  const video = categories.find((c) => c.slug === 'video');
  const sebelumDaerah = utama.filter((c) => ['nasional'].includes(c.slug));
  const setelahDaerah = utama.filter((c) => !['nasional'].includes(c.slug));

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header className={`header${green ? ' green' : ''}`}>
        <button
          className="burger-btn"
          type="button"
          aria-label="Buka menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </button>
        <a className="logo" href="/">
          <svg className="logo-mark" viewBox="0 0 66 68">
            <defs>
              <linearGradient id="lgmark" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#1fb463" />
                <stop offset="1" stopColor="#0a6b3a" />
              </linearGradient>
            </defs>
            <path fill="url(#lgmark)" d="M2 3l62 31-51 31 1-21 29-12L2 15z" />
            <path fill="#2fd06e" d="M2 19l36 14L14 52z" />
          </svg>
          <span>
            <strong>
              <span className="lg-a">GUGAH</span>
              <span className="lg-b">.CO</span>
            </strong>
            <small>Informasi Aktual, Terpercaya, dan Inspiratif</small>
          </span>
        </a>
        <form className="search" id="searchForm" onSubmit={onSubmit}>
          <svg>
            <use href="#i-search" />
          </svg>
          <input
            id="searchInput"
            type="search"
            placeholder="Cari berita, topik, atau kata kunci..."
            aria-label="Cari berita"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              filter(e.target.value);
            }}
          />
          <button aria-label="Cari">
            <svg>
              <use href="#i-search" />
            </svg>
          </button>
        </form>
        <div className="socials">
          <a
            className="yt"
            href="https://www.youtube.com/@GUGAHCO"
            target="_blank"
            rel="noopener"
            aria-label="YouTube"
          >
            <svg viewBox="0 0 24 24">
              <path fill="#fff" d="M3 6h18v12H3z" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
              <path fill="#c4121a" d="M10 8.5l6 3.5-6 3.5z" />
            </svg>
          </a>
          <a
            className="ig"
            href="https://www.instagram.com/gugahco/"
            target="_blank"
            rel="noopener"
            aria-label="Instagram"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17" cy="7" r=".8" />
            </svg>
          </a>
          <a
            className="tt"
            href="https://www.tiktok.com/@gugahco?lang=id-ID"
            target="_blank"
            rel="noopener"
            aria-label="TikTok"
          >
            <svg viewBox="0 0 24 24">
              <path
                fill="#fff"
                d="M13 2h3.500c.3 2.800 2 4.500 4.500 4.800V10c-1.700 0-3.200-.5-4.500-1.400V15a6.500 6.500 0 1 1-6.500-6.500h1V12a3 3 0 1 0 2 3z"
              />
            </svg>
          </a>
          <span className="vline"></span>
          <button id="themeBtn" aria-label="Mode gelap" onClick={toggleTheme} type="button">
            <svg>
              <use href="#i-moon" />
            </svg>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-menu" role="dialog" aria-modal="true">
          <div className="mobile-menu-backdrop" onClick={closeMenu} />
          <div className="mobile-menu-panel">
            <form className="mobile-menu-search" onSubmit={onSubmitBottom}>
              <svg>
                <use href="#i-search" />
              </svg>
              <input
                type="search"
                placeholder="Cari berita..."
                aria-label="Cari berita"
                value={bq}
                onChange={(e) => {
                  setBq(e.target.value);
                  filter(e.target.value);
                }}
              />
              <button aria-label="Cari" type="submit">
                <svg>
                  <use href="#i-search" />
                </svg>
              </button>
            </form>
            <nav className="mobile-menu-links" aria-label="Menu utama">
              <a href="/" onClick={closeMenu}>
                Beranda
              </a>
              {sebelumDaerah.map((c) => (
                <a key={c.id} href={`/kategori/${c.slug}`} onClick={closeMenu}>
                  {c.name}
                </a>
              ))}
              {daerah && (
                <div className="mm-group">
                  <span className="mm-title">Daerah</span>
                  {(daerah.children.length ? daerah.children : [{ id: 'daerah', name: 'Daerah', slug: 'daerah' }]).map((ch) => (
                    <a key={ch.id} href={`/kategori/${ch.slug}`} onClick={closeMenu}>
                      {ch.name}
                    </a>
                  ))}
                </div>
              )}
              {setelahDaerah.map((c) => (
                <a key={c.id} href={`/kategori/${c.slug}`} onClick={closeMenu}>
                  {c.name}
                </a>
              ))}
              <div className="mm-group">
                <span className="mm-title">Lainnya</span>
                {opini && (
                  <a href="/kategori/opini" onClick={closeMenu}>
                    Opini
                  </a>
                )}
                {video && (
                  <a href="/kategori/video" onClick={closeMenu}>
                    Video
                  </a>
                )}
                <a href="/galeri" onClick={closeMenu}>
                  Galeri Foto
                </a>
              </div>
              <a href="/indeks" onClick={closeMenu}>
                Indeks
              </a>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
