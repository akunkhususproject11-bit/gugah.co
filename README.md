# gugah.co

Portal berita berbasis Next.js 15 + Supabase (PostgREST/REST API dan Storage) memakai URL + anon key.

## Siapkan Supabase

1. Buat project di https://supabase.com/dashboard.
2. Buka **SQL Editor** > **New query**, tempel seluruh isi `supabase-setup.sql`, lalu klik **Run**. Skrip membuat tabel, data awal, fungsi pencarian, akses anon, dan bucket `media`.
3. Buka **Project Settings** > **API**, salin **Project URL** ke `VITE_SUPABASE_URL` dan **anon public key** ke `VITE_SUPABASE_ANON_KEY`.
4. Salin `.env.example` menjadi `.env`, lalu isi semua nilai. Buat `APP_SECRET` acak 32 byte:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
5. (Opsional) Unggah gambar bawaan `storage/media` ke bucket `media`:
   `npm run storage:setup`

## Variabel lingkungan Vercel

Tambahkan di **Project Settings** > **Environment Variables**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_MEDIA_BUCKET` (opsional, bawaan `media`)
- `APP_SECRET`
- `NEXT_PUBLIC_SITE_URL` (contoh: `https://gugah.co`)
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (opsional, kode verifikasi Google Search Console)
- `NEXT_PUBLIC_BING_SITE_VERIFICATION` (opsional, kode verifikasi Bing Webmaster Tools)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (opsional, login Google penulis)

Lalu deploy atau klik **Redeploy**.

## SEO dan pembaca realtime

1. Jalankan `supabase-live-readers.sql` sekali di Supabase **SQL Editor**. Skrip ini hanya menambah tabel `live_readers`, `article_read_stats`, dan fungsi RPC, tanpa menghapus data. Bila versi lama `supabase-live-readers.sql` sudah pernah dijalankan, jalankan `supabase-analytics.sql` untuk menambah kolom perangkat dan waktu baca.
2. Isi `NEXT_PUBLIC_SITE_URL=https://gugah.co` agar canonical, sitemap, RSS, JSON-LD, dan gambar OG memakai domain produksi.
3. Daftarkan situs di Google Search Console, lalu kirim `https://gugah.co/sitemap.xml` dan `https://gugah.co/news-sitemap.xml`. Untuk verifikasi, isi `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` dengan kode dari Search Console.
4. Fitur pembaca realtime ada di `POST /api/readers` (detak browser tiap 25 detik) dan `GET /api/readers?slug=...` (baca jumlah). Pembaca dihitung online bila aktif dalam 90 detik terakhir. Tidak ada IP yang disimpan.
5. Halaman **CMS > Analisis** (khusus Master Admin) menampilkan pembaca aktif, artikel dibaca hari ini, daftar artikel yang sedang dibaca (realtime per artikel), klasifikasi kategori, tren minat, top artikel, rata-rata waktu baca, dan perangkat pembaca. Waktu baca dikirim dari halaman artikel ke `POST /api/views` saat tab ditutup atau disembunyikan. Data gender dan usia tidak dikumpulkan.
6. URL feed WordPress lama (`/feed`, `/rss`) dialihkan ke `/rss.xml`. Bila permalink lama WordPress berbentuk lain (misalnya `/2026/12/judul-berita`), tambahkan aturan redirect 301 di `next.config.ts`.

Catatan: peringkat teratas dan lonjakan pembaca tidak dijamin oleh kode. Itu bergantung pada kualitas berita, kecepatan situs, indeks Google, dan promosi. Kapasitas 4.000 pembaca bersamaan didukung oleh heartbeat yang ringan, tetapi paket Supabase dan hosting perlu memadai untuk trafik sebesar itu.

## Cara kerja aplikasi

- Semua akses data lewat REST API Supabase (`/rest/v1/...`) memakai `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`. Tidak perlu `DATABASE_URL` atau kunci service_role.
- Media disimpan di Supabase Storage (bucket publik `media`). Rute `/media/...` mengambil file dari bucket.
- Pencarian full-text, berita terpopuler, dan penghitung baca memakai fungsi SQL (RPC) yang dibuat oleh `supabase-setup.sql`.
- Nama env lama `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` masih diterima sebagai cadangan.

## Perintah

- `npm run dev` — jalankan situs pengembangan
- `npm run build` — build produksi
- `npm run storage:setup` — unggah gambar bawaan `storage/media` ke bucket `media`
- `npm run db:local`, `npm run db:setup`, `npm run db:seed` — skrip lama untuk database lokal (tidak dipakai aplikasi)
