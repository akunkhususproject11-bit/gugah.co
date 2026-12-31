'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { NavCategory } from '@/components/site/SiteNav';

/** Ikon baris kategori di menu mobile. */
const ICON_KATEGORI: Record<string, string> = {
  politik: 'i-flag',
  hukum: 'i-scale',
  pendidikan: 'i-book',
  sport: 'i-ball',
  ekbis: 'i-bag',
  hiburan: 'i-music',
  teknologi: 'i-chip',
  'gaya-hidup': 'i-heart',
};

/** Header: logo, pencarian, media sosial, tombol mode gelap. */
export function SiteHeader({ categories = [] }: { categories?: NavCategory[] }) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const green = pathname !== '/';
  const [q, setQ] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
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
    setSearchOpen(false);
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
        <button
          className="search-toggle"
          type="button"
          aria-label="Cari berita"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((v) => !v)}
        >
          <svg>
            <use href="#i-search" />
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

      {searchOpen && (
        <form className="mobile-search-bar" onSubmit={onSubmitBottom} role="search">
          <svg>
            <use href="#i-search" />
          </svg>
          <input
            type="search"
            placeholder="Cari menu..."
            aria-label="Cari berita"
            value={bq}
            autoFocus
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
      )}

      {menuOpen && (
        <div className="mobile-menu" role="dialog" aria-modal="true">
          <div className="mobile-menu-backdrop" onClick={closeMenu} />
          <div className="mobile-menu-panel">
            <div className="mm-brand">
              <span className="lg-a">GUGAH</span>
              <span className="lg-b">.CO</span>
            </div>
            <nav className="mobile-menu-links" aria-label="Menu utama">
              <div className="mm-sec-title">Menu Utama</div>
              <a className="mm-item" href="/" onClick={closeMenu}>
                <svg className="mm-ic"><use href="#i-home" /></svg>
                <span>Beranda</span>
                <svg className="mm-chev"><use href="#i-right" /></svg>
              </a>
              {sebelumDaerah.map((c) => (
                <a className="mm-item" key={c.id} href={`/kategori/${c.slug}`} onClick={closeMenu}>
                  <svg className="mm-ic"><use href="#i-trophy" /></svg>
                  <span>{c.name}</span>
                  <svg className="mm-chev"><use href="#i-right" /></svg>
                </a>
              ))}
              {daerah && (
                <a className="mm-item" href={`/kategori/${daerah.slug}`} onClick={closeMenu}>
                  <svg className="mm-ic"><use href="#i-pin" /></svg>
                  <span>{daerah.name}</span>
                  <svg className="mm-chev"><use href="#i-right" /></svg>
                </a>
              )}

              <div className="mm-sec-title">Kategori</div>
              {(daerah?.children ?? []).map((ch) => (
                <a className="mm-item" key={ch.id} href={`/kategori/${ch.slug}`} onClick={closeMenu}>
                  <svg className="mm-ic"><use href="#i-pin" /></svg>
                  <span>{ch.name}</span>
                  <svg className="mm-chev"><use href="#i-right" /></svg>
                </a>
              ))}
              {setelahDaerah.map((c) => (
                <a className="mm-item" key={c.id} href={`/kategori/${c.slug}`} onClick={closeMenu}>
                  <svg className="mm-ic"><use href={`#${ICON_KATEGORI[c.slug] ?? 'i-chip'}`} /></svg>
                  <span>{c.name}</span>
                  <svg className="mm-chev"><use href="#i-right" /></svg>
                </a>
              ))}

              <div className="mm-sec-title">Lainnya</div>
              {opini && (
                <a className="mm-item" href="/kategori/opini" onClick={closeMenu}>
                  <svg className="mm-ic"><use href="#i-info" /></svg>
                  <span>Opini</span>
                  <svg className="mm-chev"><use href="#i-right" /></svg>
                </a>
              )}
              {video && (
                <a className="mm-item" href="/kategori/video" onClick={closeMenu}>
                  <svg className="mm-ic"><use href="#i-play" /></svg>
                  <span>Video</span>
                  <svg className="mm-chev"><use href="#i-right" /></svg>
                </a>
              )}
              <a className="mm-item" href="/galeri" onClick={closeMenu}>
                <svg className="mm-ic"><use href="#i-story" /></svg>
                <span>Story</span>
                <svg className="mm-chev"><use href="#i-right" /></svg>
              </a>
              <a className="mm-item" href="/indeks" onClick={closeMenu}>
                <svg className="mm-ic"><use href="#i-chart" /></svg>
                <span>Indeks</span>
                <svg className="mm-chev"><use href="#i-right" /></svg>
              </a>
            </nav>
            <div className="mm-foot">
              <p>Tetap terhubung dengan kami di berbagai kanal resmi</p>
              <a
                className="mm-pengaduan"
                href="https://wa.me/628788810980?text=Halo%20GUGAH.CO%2C%20saya%20ingin%20menyampaikan%20pengaduan."
                target="_blank"
                rel="noopener"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                </svg>
                Pengaduan
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
