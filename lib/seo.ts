// Konstanta dan pembuat data terstruktur (JSON-LD) untuk SEO GUGAH.CO.

export const SITE_NAME = 'GUGAH.CO';
export const SITE_TAGLINE = 'Informasi Aktual, Terpercaya, dan Inspiratif';
export const SITE_DESCRIPTION =
  'GUGAH.CO adalah portal berita yang menyajikan informasi aktual, terpercaya, dan inspiratif dari daerah, nasional, politik, hukum, pendidikan, ekonomi, olahraga, hiburan, dan teknologi.';

export const SITE_SOCIALS = [
  'https://www.youtube.com/@GUGAHCO',
  'https://www.instagram.com/gugahco/',
  'https://www.tiktok.com/@gugahco?lang=id-ID',
];

/** URL publik situs tanpa garis miring di akhir. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

/** Direktif robots yang disarankan untuk portal berita (Google News/Discover). */
export const ROBOTS_NEWS = {
  index: true,
  follow: true,
  'max-image-preview': 'large' as const,
  'max-snippet': -1,
  'max-video-preview': -1,
};

/** Ubah data JSON-LD menjadi string aman untuk tag <script>. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function organizationJsonLd() {
  const url = siteUrl();
  return {
    '@type': 'NewsMediaOrganization',
    '@id': `${url}/#organization`,
    name: SITE_NAME,
    url: `${url}/`,
    description: SITE_DESCRIPTION,
    logo: {
      '@type': 'ImageObject',
      url: `${url}/icons/icon-512.png`,
      width: 512,
      height: 512,
    },
    sameAs: SITE_SOCIALS,
  };
}

export function websiteJsonLd() {
  const url = siteUrl();
  return {
    '@type': 'WebSite',
    '@id': `${url}/#website`,
    url: `${url}/`,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: 'id-ID',
    publisher: { '@id': `${url}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${url}/cari?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
