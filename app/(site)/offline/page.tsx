import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sedang Offline' };

export default function OfflinePage() {
  return (
    <div id="view">
      <a className="v-back" href="/">
        ← Kembali ke Beranda
      </a>
      <h2 className="v-title">Anda sedang offline</h2>
      <p className="v-note">
        Koneksi internet tidak tersedia. Artikel yang pernah Anda buka tetap bisa dibaca dari cache. Coba muat ulang
        halaman ini setelah koneksi kembali.
      </p>
    </div>
  );
}
