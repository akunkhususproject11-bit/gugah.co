'use client';

import { useState } from 'react';

type SectionKey = 'berita' | 'lainnya' | 'informasi';

/** Footer situs. Di HP, daftar tautan dilipat (accordion) agar tidak panjang. */
export function SiteFooter() {
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ berita: false, lainnya: false, informasi: false });
  const toggle = (k: SectionKey) => setOpen((prev) => ({ ...prev, [k]: !prev[k] }));

  const sections: { key: SectionKey; title: string; links: [string, string][] }[] = [
    {
      key: 'berita',
      title: 'Berita',
      links: [
        ['/kategori/nasional', 'Nasional'],
        ['/kategori/daerah', 'Daerah'],
        ['/kategori/politik', 'Politik'],
        ['/kategori/hukum', 'Hukum'],
        ['/kategori/pendidikan', 'Pendidikan'],
        ['/kategori/ekbis', 'Ekbis'],
      ],
    },
    {
      key: 'lainnya',
      title: 'Lainnya',
      links: [
        ['/kategori/sport', 'Sport'],
        ['/kategori/hiburan', 'Hiburan'],
        ['/kategori/teknologi', 'Teknologi'],
        ['/kategori/gaya-hidup', 'Gaya Hidup'],
        ['/kategori/opini', 'Opini'],
        ['/galeri', 'Story'],
        ['/indeks', 'Indeks Berita'],
      ],
    },
    {
      key: 'informasi',
      title: 'Informasi',
      links: [
        ['/tentang-kami', 'Tentang Kami'],
        ['/redaksi', 'Redaksi'],
        ['/pedoman-media', 'Pedoman Media Siber'],
        ['/kebijakan-privasi', 'Kebijakan Privasi'],
        ['/disclaimer', 'Disclaimer'],
        ['/iklan', 'Pasang Iklan'],
        ['/kontak', 'Kontak'],
      ],
    },
  ];

  return (
    <footer className="footer">
      <div className="f-grid">
        <div className="f-about">
          <a className="f-logo" href="/">
            <svg className="logo-mark" viewBox="0 0 66 68">
              <defs>
                <linearGradient id="lgmarkf" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#1fb463" />
                  <stop offset="1" stopColor="#0a6b3a" />
                </linearGradient>
              </defs>
              <path fill="url(#lgmarkf)" d="M2 3l62 31-51 31 1-21 29-12L2 15z" />
              <path fill="#2fd06e" d="M2 19l36 14L14 52z" />
            </svg>
            <strong>
              <span className="lg-a">GUGAH</span>
              <span className="lg-b">.CO</span>
            </strong>
          </a>
          <p>
            Portal berita yang menyajikan informasi aktual, terpercaya, dan inspiratif, mulai dari kabar daerah dan
            nasional sampai politik, hukum, pendidikan, ekonomi, olahraga, dan teknologi.
          </p>
          <div className="f-social">
            <a
              className="yt"
              href="https://www.youtube.com/@GUGAHCO"
              target="_blank"
              rel="noopener"
              aria-label="YouTube"
              title="YouTube"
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
              title="Instagram"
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
              title="TikTok"
            >
              <svg viewBox="0 0 24 24">
                <path
                  fill="#fff"
                  d="M13 2h3.500c.3 2.800 2 4.500 4.500 4.800V10c-1.700 0-3.200-.5-4.500-1.400V15a6.500 6.500 0 1 1-6.500-6.500h1V12a3 3 0 1 0 2 3z"
                />
              </svg>
            </a>
            <a
              className="wa"
              href="https://wa.me/628788810980"
              target="_blank"
              rel="noopener"
              aria-label="WhatsApp"
              title="WhatsApp"
            >
              <svg viewBox="0 0 24 24" fill="#fff">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
              </svg>
            </a>
            <a className="mail" href="mailto:redaksi@gugah.co" aria-label="Email" title="Email">
              <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
            </a>
          </div>
        </div>
        {sections.map((s) => (
          <section key={s.key} className={`f-sec${open[s.key] ? ' open' : ''}`}>
            <button type="button" className="f-sec-head" aria-expanded={open[s.key]} onClick={() => toggle(s.key)}>
              <h4>{s.title}</h4>
              <svg className="f-chev" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M12 16 5 9h14z" />
              </svg>
            </button>
            <nav aria-label={s.title} className="f-sec-body">
              {s.links.map(([href, label]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </nav>
          </section>
        ))}
        <div className="f-contact">
          <h4>Kontak Redaksi</h4>
          <p className="fc-line">
            <b>Alamat</b>
            Jl. Ganda Negara No. 17, RT 17 RW 09, Nagri Kidul, Purwakarta 41111
          </p>
          <p className="fc-line">
            <b>Email</b>
            <a href="mailto:redaksi@gugah.co">redaksi@gugah.co</a>
          </p>
          <p className="fc-line">
            <b>WhatsApp</b>
            <a href="https://wa.me/628788810980" target="_blank" rel="noopener">
              0878-8881-0980
            </a>
          </p>
        </div>
      </div>
      <div className="f-bottom">
        <span>© 2026 GUGAH.CO. Hak cipta dilindungi undang-undang.</span>
        <span>Informasi Aktual, Terpercaya, dan Inspiratif</span>
      </div>
    </footer>
  );
}
