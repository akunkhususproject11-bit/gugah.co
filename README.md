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
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (opsional, login Google penulis)

Lalu deploy atau klik **Redeploy**.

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
