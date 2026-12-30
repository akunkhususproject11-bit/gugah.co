import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Poppins, Roboto } from 'next/font/google';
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

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'GUGAH.CO - Informasi Aktual, Terpercaya, dan Inspiratif',
    template: '%s - GUGAH.CO',
  },
  description:
    'GUGAH.CO adalah portal berita yang menyajikan informasi aktual, terpercaya, dan inspiratif dari daerah, nasional, politik, hukum, pendidikan, ekonomi, olahraga, hiburan, dan teknologi.',
  applicationName: 'GUGAH.CO',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/icon-192.png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'GUGAH.CO',
    title: 'GUGAH.CO - Informasi Aktual, Terpercaya, dan Inspiratif',
    description: 'Portal berita: informasi aktual, terpercaya, dan inspiratif.',
    url: '/',
    images: ['/icons/icon-512.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GUGAH.CO - Informasi Aktual, Terpercaya, dan Inspiratif',
    description: 'Portal berita: informasi aktual, terpercaya, dan inspiratif.',
  },
  robots: { index: true, follow: true },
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
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('dark')==='1')document.body.classList.add('dark');}catch(e){}",
          }}
        />
      </body>
    </html>
  );
}
