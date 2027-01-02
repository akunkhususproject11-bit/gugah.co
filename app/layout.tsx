import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Poppins, Roboto } from 'next/font/google';
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  ROBOTS_NEWS,
  jsonLdString,
  organizationJsonLd,
  siteUrl,
  websiteJsonLd,
} from '@/lib/seo';
import './globals.css';

const roboto = Roboto({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  display: 'swap',
  variable: '--font-roboto',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['800'],
  display: 'swap',
  variable: '--font-poppins',
});

const SITE_URL = siteUrl();
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;

const homeTitle = `${SITE_NAME} - ${SITE_TAGLINE}`;

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [organizationJsonLd(), websiteJsonLd()],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: homeTitle,
    template: `%s - ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/icon-192.png' }],
  },
  alternates: {
    canonical: '/',
    types: { 'application/rss+xml': '/rss.xml' },
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: SITE_NAME,
    title: homeTitle,
    description: 'Portal berita: informasi aktual, terpercaya, dan inspiratif.',
    url: '/',
    images: ['/icons/icon-512.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: homeTitle,
    description: 'Portal berita: informasi aktual, terpercaya, dan inspiratif.',
  },
  robots: { ...ROBOTS_NEWS, googleBot: ROBOTS_NEWS },
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    ...(bingVerification ? { other: { 'msvalidate.01': bingVerification } } : {}),
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b7a43',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className={`${roboto.variable} ${poppins.variable}`}>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(structuredData) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('dark')==='1')document.body.classList.add('dark');}catch(e){}",
          }}
        />
      </body>
    </html>
  );
}
