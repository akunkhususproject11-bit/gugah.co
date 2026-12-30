import { Skyline } from './Deco';

export function stripHtml(html: string) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function paragraphsOf(body: string) {
  return body
    .split(/<\/p>/i)
    .map((p) => stripHtml(p))
    .filter(Boolean);
}

export function excerptOf(body: string, max = 190) {
  const t = stripHtml(body);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '') + '…';
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12h17M14 6l6 6-6 6" />
  </svg>
);

/** Hero halaman statis (Pedoman, Tentang Kami, dll.) sesuai referensi. */
export function PageHero({
  title,
  description,
  description2,
  cta,
  ctaHref = '#konten',
}: {
  title: string;
  description?: string;
  description2?: string;
  cta?: string;
  ctaHref?: string;
}) {
  const [first, ...restArr] = title.split(' ');
  const rest = restArr.join(' ');
  return (
    <section className="phero">
      <img className="ph-img" src="/images/login-purwakarta.webp" alt="" decoding="async" fetchPriority="high" />
      <div className="ph-content">
        <nav className="ph-crumbs" aria-label="Breadcrumb">
          <a href="/">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.5 1.5 11.5H4.5V21h5.5v-6h4v6h5.5V11.5h3z" />
            </svg>
            Beranda
          </a>
          <span>›</span>
          <b>{title}</b>
        </nav>
        <h1 className="ph-title">
          {first}
          {rest && (
            <>
              <br />
              <span>{rest}</span>
            </>
          )}
        </h1>
        <i className="ph-line" />
        {description && <p>{description}</p>}
        {description2 && <p>{description2}</p>}
        {cta && (
          <a className="hb-btn" href={ctaHref}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="5" y="3" width="14" height="18" rx="2" />
              <path d="M9 8h6M9 12h6M9 16h4" />
            </svg>
            {cta} <Arrow />
          </a>
        )}
      </div>
    </section>
  );
}

/** Hero halaman Redaksi (versi terang) sesuai referensi. */
export function RedaksiHero({ description, description2 }: { description?: string; description2?: string }) {
  return (
    <section className="phero rhero">
      <span className="rh-wave" aria-hidden="true"></span>
      <img className="rh-img" src="/images/login-purwakarta.webp" alt="" decoding="async" />
      <div className="ph-content">
        <span className="rh-pill">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3.3 0-6 1.8-6 4v2h12v-2c0-2.2-2.7-4-6-4zm8-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm.5 2.2c1.7.5 3.5 1.7 3.5 3.8v2h-3v-2c0-1.4-.6-2.7-1.5-3.6.3-.1.6-.2 1-.2z" />
          </svg>
          Tim Redaksi GUGAH.CO
        </span>
        <h1 className="ph-title dark">Redaksi</h1>
        <i className="ph-line" />
        {description && <p>{description}</p>}
        {description2 && <p>{description2}</p>}
        <a className="hb-btn" href="/kontak">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
          </svg>
          Hubungi Kami <Arrow />
        </a>
      </div>
    </section>
  );
}

/** Hero halaman Kontak (hijau penuh) sesuai referensi. */
export function KontakHero() {
  return (
    <section className="khero">
      <img className="kh-img" src="/images/login-purwakarta.webp" alt="" decoding="async" />
      <div className="kh-content">
        <h1>Kontak</h1>
        <p>
          Kami siap terhubung dengan Anda.
          <br />
          Untuk informasi, saran, atau kerja sama.
        </p>
        <i className="ph-line" />
      </div>
    </section>
  );
}

const YtIcon = () => (
  <svg viewBox="0 0 24 24">
    <rect x="2" y="5" width="20" height="14" rx="4" fill="#c4121a" />
    <path fill="#fff" d="M10 8.5l6 3.5-6 3.5z" />
  </svg>
);
const IgIcon = () => (
  <svg viewBox="0 0 24 24">
    <defs>
      <linearGradient id="kig" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor="#feda75" />
        <stop offset=".5" stopColor="#d62976" />
        <stop offset="1" stopColor="#962fbf" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#kig)" />
    <g fill="none" stroke="#fff" strokeWidth="2">
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="#fff" stroke="none" />
    </g>
  </svg>
);
const TtIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="11" fill="#111" />
    <path
      fill="#25f4ee"
      d="M14 5.5h2c.2 1.6 1.2 2.7 2.8 3v2c-1.1 0-2-.3-2.8-.8v5.1a4.7 4.7 0 1 1-4.7-4.7v2.1a2.6 2.6 0 1 0 2.6 2.6V5.5z"
    />
    <path
      fill="#fff"
      d="M13.5 5.5h1.6c.2 1.3 1 2.2 2.3 2.5v1.6c-.9 0-1.7-.3-2.3-.7v4.9a4.3 4.3 0 1 1-4.3-4.3v1.7a2.6 2.6 0 1 0 2.7 2.6V5.5z"
    />
  </svg>
);

/** Isi halaman Kontak: kartu kontak + kartu ajakan. */
export function KontakBody() {
  return (
    <section className="kbody">
      <div className="klist">
        <div className="kcard">
          <span className="kico">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 21V5l8-3 8 3v16h-6v-5h-4v5H4zm4-12h2V7H8v2zm4 0h2V7h-2v2zm4 0h2V7h-2v2zm-8 4h2v-2H8v2zm4 0h2v-2h-2v2zm4 0h2v-2h-2v2z" />
            </svg>
          </span>
          <div>
            <b>PT. Tarekah Hade Rancage</b>
            <p>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z" />
              </svg>
              Jalan Ganda Negara No. 17, RT 17 RW 09, Kelurahan Nagri Kidul, Kabupaten Purwakarta, Jawa Barat 41111
            </p>
          </div>
        </div>
        <div className="kcard">
          <span className="kico">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </span>
          <div>
            <b>Email</b>
            <p className="green">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M3 5h18v14H3V5zm2 2 7 5 7-5H5z" />
              </svg>
              <a href="mailto:redaksi@gugah.co">redaksi@gugah.co</a>
            </p>
          </div>
        </div>
        <div className="kcard">
          <span className="kico">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.4A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .3-3.3-.7s-3.9-3.6-4-3.8c-.2-.2-1-1.3-1-2.5s.6-1.7.9-2c.2-.2.4-.3.6-.3h.5c.2 0 .4 0 .6.4l.8 2c.1.2 0 .4-.1.5l-.4.5c-.1.2-.3.3-.1.6.2.3.8 1.2 1.6 1.9 1.1.9 1.9 1.2 2.2 1.3.2.1.4.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.9.9c.2.1.4.2.5.3.1.2.1.7-.2 1.3z" />
            </svg>
          </span>
          <div>
            <b>WhatsApp</b>
            <p className="green">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.3 0 .7-.3 1l-2.2 2.2z" />
              </svg>
              <a href="https://wa.me/628788810980" target="_blank" rel="noopener">
                0878-8881-0980
              </a>
            </p>
          </div>
        </div>
        <div className="kcard ksocial">
          <a href="https://www.youtube.com/@GUGAHCO" target="_blank" rel="noopener">
            <span className="social-ic">
              <YtIcon />
            </span>
            <span>
              <b>YouTube</b>
              <small>@GUGAHCO</small>
            </span>
          </a>
          <a href="https://www.instagram.com/gugahco/" target="_blank" rel="noopener">
            <span className="social-ic">
              <IgIcon />
            </span>
            <span>
              <b>Instagram</b>
              <small>@gugahco</small>
            </span>
          </a>
          <a href="https://www.tiktok.com/@gugahco?lang=id-ID" target="_blank" rel="noopener">
            <span className="social-ic">
              <TtIcon />
            </span>
            <span>
              <b>TikTok</b>
              <small>@gugahco</small>
            </span>
          </a>
        </div>
      </div>
      <aside className="kpromo">
        <Skyline />
        <p>
          Bersama GUGAH.CO
          <br />
          Membangun Informasi
          <br />
          untuk Purwakarta
        </p>
        <i className="kpromo-line" aria-hidden="true"></i>
      </aside>
    </section>
  );
}
