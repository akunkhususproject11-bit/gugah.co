import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Halaman tidak ditemukan' };

export default function RootNotFound() {
  return (
    <div id="view" style={{ fontFamily: 'Roboto, Arial, sans-serif', color: '#0d1b2a' }}>
      <a className="v-back" href="/" style={{ color: '#0b7a43', fontWeight: 700, fontSize: 14, textDecoration: 'none' }}>
        ← Kembali ke Beranda
      </a>
      <h2 className="v-title" style={{ fontSize: 26, margin: '18px 0' }}>
        Halaman tidak ditemukan
      </h2>
      <p className="v-note" style={{ color: '#55606e', fontSize: 14 }}>
        Halaman atau berita yang Anda cari tidak tersedia atau sudah dipindahkan.
      </p>
    </div>
  );
}
