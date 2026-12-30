# gugah.co

Portal berita berbasis Next.js 15 + Prisma + Supabase (PostgreSQL dan Storage).

## Siapkan Supabase

1. Buat project di https://supabase.com/dashboard.
2. Ambil connection string: **Connect** > **Connection string** > **Session pooler**. Salin ke `DATABASE_URL`.
3. Ambil URL dan service key: **Project Settings** > **API**. Salin **Project URL** ke `SUPABASE_URL` dan kunci `service_role` / secret ke `SUPABASE_SERVICE_ROLE_KEY`.
4. Salin `.env.example` menjadi `.env`, lalu isi semua nilai. Buat `APP_SECRET` acak 32 byte:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
5. Isi skema dan data awal ke database Supabase:
   `npm run db:setup`
   `npm run db:seed`
6. Buat bucket `media` (publik) dan unggah gambar bawaan `storage/media`:
   `npm run storage:setup`

## Variabel lingkungan Vercel

Tambahkan di **Project Settings** > **Environment Variables**:

- `DATABASE_URL`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_MEDIA_BUCKET` (opsional, bawaan `media`)
- `APP_SECRET`
- `NEXT_PUBLIC_SITE_URL` (contoh: `https://gugah.co`)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (opsional, login Google penulis)

Lalu deploy atau klik **Redeploy**.

## Cara kerja media

- Bila `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` diisi, unggahan admin disimpan di Supabase Storage (bucket publik). Rute `/media/...` mengambil file dari bucket.
- Bila kosong, media disimpan di disk lokal `storage/media` (hanya untuk pengembangan).
- `npm run storage:setup` membuat bucket dan mengunggah file bawaan `storage/media`. Jalankan ulang setelah mengganti gambar bawaan.

## Perintah

- `npm run dev` — jalankan situs pengembangan
- `npm run build` — build produksi
- `npm run db:setup` — buat tabel + trigger pencarian di database
- `npm run db:seed` — isi data awal
- `npm run storage:setup` — buat bucket Supabase dan unggah gambar bawaan
