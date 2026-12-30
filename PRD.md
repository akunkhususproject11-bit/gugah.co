# PRD: Portal Berita GUGAH.CO

Versi 0.1 (draf) · 30 Desember 2026

## 1. Ringkasan
GUGAH.CO adalah portal berita ("Informasi Aktual, Terpercaya, dan Inspiratif") berbasis web dan PWA, dengan CMS untuk redaksi. Acuan tampilan publik: prototipe `gugah-co-hijau.html`.

**Stack:** React lewat Next.js (App Router) + TypeScript, PostgreSQL + Prisma, PWA.
Next.js dipilih karena portal berita butuh SSR: halaman artikel harus terbaca mesin pencari dan punya preview saat dibagikan.

## 2. Tujuan dan metrik (angka target adalah usulan)
| Tujuan | Metrik | Target |
|---|---|---|
| Halaman cepat | LCP mobile (p75) | ≤ 2,5 detik |
| Responsif | INP (p75) | ≤ 200 ms |
| Stabil | CLS (p75) | ≤ 0,1 |
| Bisa diindeks | Artikel terbit masuk sitemap | ≤ 5 menit |
| Redaksi mandiri | Terbit berita tanpa bantuan developer | 100% |
| Andal | Uptime bulanan | ≥ 99,5% |

## 3. Pengguna dan hak akses
Pembaca tidak perlu login: baca, cari, bagikan, pasang PWA.

Ada 4 role untuk CMS:

| Hak | Master Admin | Editor | Penulis | Kontributor |
|---|:-:|:-:|:-:|:-:|
| Tulis draf dan ajukan review | ✅ | ✅ | ✅ | ✅ |
| Edit artikel sendiri yang belum terbit | ✅ | ✅ | ✅ | ✅ |
| Upload foto | ✅ | ✅ | ✅ | Hanya untuk drafnya, maks. 5 per artikel |
| Edit artikel orang lain | ✅ | ✅ | ❌ | ❌ |
| Review, kembalikan, terbitkan, jadwalkan | ✅ | ✅ | ❌ | ❌ |
| Koreksi dan arsipkan artikel terbit | ✅ | ✅ | ❌ | ❌ |
| Headline, breaking news, rekomendasi, story | ✅ | ✅ | ❌ | ❌ |
| Kelola kategori dan tag | ✅ | ✅ | Usul tag | ❌ |
| Kelola user dan role | ✅ | ❌ | ❌ | ❌ |
| Halaman statis, iklan, pengaturan, audit log | ✅ | ❌ | ❌ | ❌ |
| Hapus permanen | ✅ | ❌ | ❌ | ❌ |

- **Master Admin:** pemegang sistem. Minimal harus selalu ada 1 akun aktif.
- **Editor:** penanggung jawab isi yang terbit.
- **Penulis:** penulis internal redaksi.
- **Kontributor:** penulis luar; akun dibuat oleh Master Admin, bukan daftar sendiri.

## 4. Ruang lingkup

### 4.1 Situs publik (MVP)
| ID | Fitur | Kriteria selesai |
|---|---|---|
| P1 | Top bar, header, menu kategori, dropdown | Tanggal dan jam WIB, semua link aktif |
| P2 | Breaking news | Diisi editor, bisa digeser, ada masa berlaku |
| P3 | Story (Galeri) di bawah breaking news | Per kategori + sorotan Rekomendasi, progress bar, ketuk kiri/kanan, tahan untuk jeda |
| P4 | Headline slider | Maks. 4, urutan diatur editor |
| P5 | Susunan 2 kolom | Kiri headline + Terbaru, kanan Terpopuler + Rekomendasi; 1 kolom di HP |
| P6 | Terpopuler | 5 berita, foto di kiri, dari jumlah baca 7 hari terakhir |
| P7 | Rekomendasi | 3 di beranda, dipilih editor |
| P8 | Halaman kategori dan indeks | Paginasi, filter tanggal di indeks |
| P9 | Detail artikel | Judul, penulis, editor, waktu terbit dan diperbarui, foto + kredit, tag, bagikan, berita terkait |
| P10 | Pencarian | Full-text PostgreSQL atas judul, ringkasan, isi |
| P11 | Dark mode | Pilihan tersimpan di perangkat |
| P12 | Footer dan halaman statis | Tentang, Redaksi, Pedoman Media Siber, Privasi, Disclaimer, Iklan, Kontak |

### 4.2 CMS (MVP)
| ID | Fitur |
|---|---|
| C1 | Login dengan 2FA (wajib untuk Master Admin dan Editor) |
| C2 | Editor teks kaya, autosave, preview |
| C3 | Alur: draf → review → terjadwal/terbit → diarsipkan |
| C4 | Media library: upload, crop 16:9 dan 9:16, alt text, kredit |
| C5 | Kelola headline, breaking news, rekomendasi, story |
| C6 | Riwayat revisi dan catatan koreksi |
| C7 | Kelola user, kategori, tag |
| C8 | Audit log |

### 4.3 Fase berikutnya
Notifikasi push, komentar termoderasi, newsletter, slot iklan, video, langganan.

### 4.4 Di luar lingkup MVP
Aplikasi native, paywall, akun pembaca.

## 5. PWA
- Bisa dipasang di Android, iOS, dan desktop.
- Artikel yang pernah dibuka bisa dibaca saat offline; selain itu tampil halaman offline.
- Ada pemberitahuan saat versi baru tersedia.
- Halaman CMS dan data login tidak pernah di-cache.

## 6. Data utama
| Tabel | Kolom penting |
|---|---|
| users | id, name, email (unik), password_hash, role (`master_admin`, `editor`, `penulis`, `kontributor`), totp_secret (terenkripsi), is_active |
| sessions | id, user_id, token_hash, expires_at |
| categories | id, name, slug (unik), parent_id, sort_order |
| articles | id, slug (unik), title, excerpt, body, status, category_id, author_id, editor_id, cover_media_id, published_at, updated_at, search_vector |
| tags, article_tags | relasi banyak-ke-banyak |
| media | id, key, mime, width, height, alt, credit, uploaded_by |
| placements | id, type (headline/breaking/recommendation/story), article_id, position, starts_at, ends_at |
| article_views | article_id, date, count |
| revisions | id, article_id, user_id, snapshot, note, created_at |
| pages | slug, title, body |
| audit_logs | id, user_id, action, entity, entity_id, ip, created_at |

## 7. Rute dan API
Publik: `/`, `/kategori/[slug]`, `/berita/[slug]`, `/indeks`, `/cari`, `/galeri`, `/[halaman]`, `/sitemap.xml`, `/news-sitemap.xml`, `/rss.xml`.
CMS: `/admin/*`.
API: `GET /api/search`, `POST /api/views`, `/api/admin/{articles,media,placements,users}` (wajib login + cek peran).

## 8. Kebutuhan non-fungsional
- **Keamanan:** ikuti `skills/keamanan/SKILL.md`.
- **SEO:** SSR/ISR, metadata dan Open Graph per artikel, JSON-LD `NewsArticle`, URL bersih.
- **Aksesibilitas:** WCAG 2.1 AA.
- **Cadangan:** backup database harian, simpan 30 hari, uji restore bulanan.
- **Kepatuhan:** UU 40/1999 tentang Pers, Pedoman Pemberitaan Media Siber (hak jawab, koreksi, label iklan), UU 27/2022 tentang Pelindungan Data Pribadi. Perlu dicek oleh redaksi atau ahli hukum.

## 9. Tahapan (estimasi kasar untuk 1 developer)
| Fase | Isi | Estimasi |
|---|---|---|
| 1 | Setup, skema database, login, peran | 1–2 minggu |
| 2 | CMS artikel dan media | 2–3 minggu |
| 3 | Situs publik sesuai prototipe, story | 2 minggu |
| 4 | PWA, SEO, pencarian | 1 minggu |
| 5 | Uji keamanan, performa, UAT, rilis | 1–2 minggu |

## 10. Pertanyaan terbuka
- Hosting di mana (VPS sendiri atau layanan terkelola)?
- Foto disimpan di mana (object storage S3-compatible disarankan)?
- Perkiraan jumlah pembaca dan berita per hari?
- Siapa susunan redaksi dan badan hukum penerbit?
- Berita lama perlu dimigrasi?
