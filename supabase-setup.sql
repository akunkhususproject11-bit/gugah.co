-- =====================================================================
-- GUGAH.CO - Setup lengkap Supabase (tabel + data awal)
-- Cara pakai:
--   1. Buka Supabase Dashboard > SQL Editor > New query.
--   2. Tempel seluruh isi file ini, lalu klik Run.
--   3. Jalankan sekali saja. Skrip ini menghapus tabel lama lalu membuat ulang.
--
-- Akun admin awal (kata sandi sama semua):
--   Master Admin : redaksi@gugah.co
--   Editor       : editor@gugah.co
--   Penulis      : penulis@gugah.co
--   Kontributor  : kontributor@gugah.co
--   Kata sandi   : Kunci@2026!
--   Segera ganti setelah login pertama.
-- =====================================================================

BEGIN;

-- Bersihkan objek lama (semua data lama ikut terhapus).
DROP TABLE IF EXISTS "audit_logs", "comments", "article_likes", "revisions", "article_views", "placements", "article_tags",
  "articles", "media", "tags", "categories", "pages", "sessions", "users", "live_readers", "article_read_stats" CASCADE;
DROP TYPE IF EXISTS "Role", "ArticleStatus", "PlacementType";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('master_admin', 'editor', 'penulis', 'kontributor');

-- CreateEnum
CREATE TYPE "ArticleStatus" AS ENUM ('draft', 'review', 'scheduled', 'published', 'archived');

-- CreateEnum
CREATE TYPE "PlacementType" AS ENUM ('headline', 'breaking', 'recommendation', 'story', 'latest');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "totp_secret" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "password_changed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "parent_id" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "tagline" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT '',
    "cover_key" TEXT,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "articles" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "ArticleStatus" NOT NULL DEFAULT 'draft',
    "category_id" TEXT,
    "author_id" TEXT NOT NULL,
    "editor_id" TEXT,
    "cover_media_id" TEXT,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "search_vector" tsvector,

    CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "proposed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "article_tags" (
    "article_id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,

    CONSTRAINT "article_tags_pkey" PRIMARY KEY ("article_id","tag_id")
);

-- CreateTable
CREATE TABLE "media" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "alt" TEXT NOT NULL DEFAULT '',
    "credit" TEXT NOT NULL DEFAULT '',
    "uploaded_by" TEXT NOT NULL,
    "article_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "placements" (
    "id" TEXT NOT NULL,
    "type" "PlacementType" NOT NULL,
    "article_id" TEXT,
    "category_id" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "placements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "article_views" (
    "article_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "article_views_pkey" PRIMARY KEY ("article_id","date")
);

-- CreateTable
CREATE TABLE "revisions" (
    "id" TEXT NOT NULL,
    "article_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pages" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pages_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT,
    "ip" TEXT,
    "user_agent" TEXT,
    "device" TEXT,
    "location" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" TEXT NOT NULL,
    "article_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "article_likes" (
    "article_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_likes_pkey" PRIMARY KEY ("article_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "articles_slug_key" ON "articles"("slug");

-- CreateIndex
CREATE INDEX "articles_status_published_at_idx" ON "articles"("status", "published_at");

-- CreateIndex
CREATE INDEX "articles_category_id_idx" ON "articles"("category_id");

-- CreateIndex
CREATE INDEX "articles_author_id_idx" ON "articles"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "tags_slug_key" ON "tags"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "media_key_key" ON "media"("key");

-- CreateIndex
CREATE INDEX "media_article_id_idx" ON "media"("article_id");

-- CreateIndex
CREATE INDEX "media_uploaded_by_idx" ON "media"("uploaded_by");

-- CreateIndex
CREATE INDEX "placements_type_position_idx" ON "placements"("type", "position");

-- CreateIndex
CREATE INDEX "article_views_date_idx" ON "article_views"("date");

-- CreateIndex
CREATE INDEX "revisions_article_id_idx" ON "revisions"("article_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "comments_article_id_idx" ON "comments"("article_id");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_editor_id_fkey" FOREIGN KEY ("editor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_cover_media_id_fkey" FOREIGN KEY ("cover_media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_tags" ADD CONSTRAINT "article_tags_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_tags" ADD CONSTRAINT "article_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placements" ADD CONSTRAINT "placements_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placements" ADD CONSTRAINT "placements_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_views" ADD CONSTRAINT "article_views_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revisions" ADD CONSTRAINT "revisions_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revisions" ADD CONSTRAINT "revisions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_likes" ADD CONSTRAINT "article_likes_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_likes" ADD CONSTRAINT "article_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Trigger pencarian full-text (bahasa Indonesia).
CREATE OR REPLACE FUNCTION gugah_articles_search_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('indonesian', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('indonesian', coalesce(NEW.excerpt, '')), 'B') ||
    setweight(to_tsvector('indonesian', regexp_replace(coalesce(NEW.body, ''), '<[^>]+>', ' ', 'g')), 'C');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS articles_search_trigger ON "articles";
CREATE TRIGGER articles_search_trigger
  BEFORE INSERT OR UPDATE OF title, excerpt, body ON "articles"
  FOR EACH ROW EXECUTE FUNCTION gugah_articles_search_update();

CREATE INDEX IF NOT EXISTS articles_search_idx ON "articles" USING GIN (search_vector);

-- Data awal.
-- users (4)
INSERT INTO "users" ("id", "name", "email", "password_hash", "role", "totp_secret", "is_active", "created_at", "failed_login_count", "last_login_at", "locked_until", "password_changed_at") VALUES ('cmyakkbgn0000i5psb6pgalgb', 'Pemegang Sistem', 'redaksi@gugah.co', '$2b$10$DRwNCEpNGdP0WNzjhizKW.lByhXj5Ux6FAJRDjiKrsXJBNceHkucq', 'master_admin', NULL, true, '2026-12-30 20:10:11.59', 0, NULL, NULL, '2026-12-30 20:10:11.585');
INSERT INTO "users" ("id", "name", "email", "password_hash", "role", "totp_secret", "is_active", "created_at", "failed_login_count", "last_login_at", "locked_until", "password_changed_at") VALUES ('cmyakkbog0001i5ps5xsh03vk', 'Editor GUGAH', 'editor@gugah.co', '$2b$10$DRwNCEpNGdP0WNzjhizKW.lByhXj5Ux6FAJRDjiKrsXJBNceHkucq', 'editor', NULL, true, '2026-12-30 20:10:11.873', 0, NULL, NULL, '2026-12-30 20:10:11.871');
INSERT INTO "users" ("id", "name", "email", "password_hash", "role", "totp_secret", "is_active", "created_at", "failed_login_count", "last_login_at", "locked_until", "password_changed_at") VALUES ('cmyakkbw00002i5psfva9s9cs', 'Penulis GUGAH', 'penulis@gugah.co', '$2b$10$DRwNCEpNGdP0WNzjhizKW.lByhXj5Ux6FAJRDjiKrsXJBNceHkucq', 'penulis', NULL, true, '2026-12-30 20:10:12.144', 0, NULL, NULL, '2026-12-30 20:10:12.143');
INSERT INTO "users" ("id", "name", "email", "password_hash", "role", "totp_secret", "is_active", "created_at", "failed_login_count", "last_login_at", "locked_until", "password_changed_at") VALUES ('cmyakkc3l0003i5ps29gvg49g', 'Kontributor GUGAH', 'kontributor@gugah.co', '$2b$10$DRwNCEpNGdP0WNzjhizKW.lByhXj5Ux6FAJRDjiKrsXJBNceHkucq', 'kontributor', NULL, true, '2026-12-30 20:10:12.417', 0, NULL, NULL, '2026-12-30 20:10:12.415');

-- categories (16)
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc3r0004i5psiecsw2a4', 'Nasional', 'nasional', NULL, 1, 'Berita dari seluruh Indonesia', 'i-museum', 'cat-nasional.jpg');
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc3u0005i5ps7yl1gcfl', 'Daerah', 'daerah', NULL, 2, 'Informasi daerah terkini', 'i-pin', 'cat-daerah.jpg');
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc3w0006i5psbwj5xw7c', 'Politik', 'politik', NULL, 3, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc3z0007i5psdtif3e4y', 'Hukum', 'hukum', NULL, 4, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc410008i5ps0q0ius9h', 'Pendidikan', 'pendidikan', NULL, 5, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc430009i5ps1cummc31', 'Sport', 'sport', NULL, 6, 'Dunia olahraga', 'i-trophy', 'cat-sport.jpg');
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc45000ai5psvksm06m8', 'Ekbis', 'ekbis', NULL, 7, 'Ekonomi & Bisnis', 'i-chart', 'cat-ekbis.jpg');
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc47000bi5ps72r0xnb9', 'Hiburan', 'hiburan', NULL, 8, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc49000ci5psmyfrz7mn', 'Teknologi', 'teknologi', NULL, 9, 'Inovasi & Teknologi', 'i-chip', 'cat-teknologi.jpg');
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4b000di5psuwijpo7m', 'Gaya Hidup', 'gaya-hidup', NULL, 10, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4c000ei5psv8vpvoa7', 'Opini', 'opini', NULL, 11, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4e000fi5pst2k3r861', 'Video', 'video', NULL, 12, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4g000hi5ps9zmhnn4e', 'Batam', 'batam', 'cmyakkc3u0005i5ps7yl1gcfl', 1, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4j000ji5psqd5zu8gk', 'Tanjungpinang', 'tanjungpinang', 'cmyakkc3u0005i5ps7yl1gcfl', 2, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4l000li5psy95nbm5a', 'Bintan', 'bintan', 'cmyakkc3u0005i5ps7yl1gcfl', 3, '', '', NULL);
INSERT INTO "categories" ("id", "name", "slug", "parent_id", "sort_order", "tagline", "icon", "cover_key") VALUES ('cmyakkc4m000ni5ps7ejykl47', 'Karimun', 'karimun', 'cmyakkc3u0005i5ps7yl1gcfl', 4, '', '', NULL);

-- tags (27)
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbi001mi5psmfjogg9k', 'Kepri', 'kepri', false, '2026-12-30 20:10:12.703');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbl001ni5psq1rimoil', 'Infrastruktur', 'infrastruktur', false, '2026-12-30 20:10:12.705');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbn001oi5ps4s45igz8', 'Pembangunan', 'pembangunan', false, '2026-12-30 20:10:12.707');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbo001pi5psyivvkfzj', 'Pelayanan Publik', 'pelayanan-publik', false, '2026-12-30 20:10:12.709');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbq001qi5pslwdo12k5', 'Polda Kepri', 'polda-kepri', false, '2026-12-30 20:10:12.71');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbr001ri5pse9fuk5lv', 'Lalu Lintas', 'lalu-lintas', false, '2026-12-30 20:10:12.711');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbs001si5psy5aaz56l', 'Operasi Zebra', 'operasi-zebra', false, '2026-12-30 20:10:12.713');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbu001ti5ps99ws0kci', 'DPRD Kepri', 'dprd-kepri', false, '2026-12-30 20:10:12.714');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbv001ui5ps6h202x65', 'Anggaran', 'anggaran', false, '2026-12-30 20:10:12.716');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbx001vi5ps44py4x4v', 'UMKM', 'umkm', false, '2026-12-30 20:10:12.717');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcbz001wi5ps9np0zpwb', 'Digitalisasi', 'digitalisasi', false, '2026-12-30 20:10:12.719');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcc0001xi5psexqxfr0w', 'Ekonomi', 'ekonomi', false, '2026-12-30 20:10:12.721');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcc2001yi5psg7qgzvwz', 'Data Kependudukan', 'data-kependudukan', false, '2026-12-30 20:10:12.723');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcc4001zi5pszsvrgziw', 'Keamanan Siber', 'keamanan-siber', false, '2026-12-30 20:10:12.725');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcc60020i5pspucufs60', 'Layanan Digital', 'layanan-digital', false, '2026-12-30 20:10:12.726');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcc70021i5pssojb8lhk', 'Kebijakan Publik', 'kebijakan-publik', false, '2026-12-30 20:10:12.728');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcc90022i5psf1wyz9py', 'Partisipasi', 'partisipasi', false, '2026-12-30 20:10:12.729');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcca0023i5ps6ydllbzv', 'Dukcapil', 'dukcapil', false, '2026-12-30 20:10:12.731');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccc0024i5ps35y0eznf', 'SIAK', 'siak', false, '2026-12-30 20:10:12.732');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccd0025i5ps8h10au1g', 'Bintan', 'bintan', false, '2026-12-30 20:10:12.733');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccf0026i5psngtqju4e', 'Transportasi', 'transportasi', false, '2026-12-30 20:10:12.735');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkcch0027i5psm9o44li6', 'Tahun Baru', 'tahun-baru', false, '2026-12-30 20:10:12.737');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccj0028i5psnaud6pt9', 'Kemenhub', 'kemenhub', false, '2026-12-30 20:10:12.739');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccl0029i5ps98m7e9tf', 'Pemerintah', 'pemerintah', false, '2026-12-30 20:10:12.741');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccn002ai5psdotvj6nu', 'Administrasi', 'administrasi', false, '2026-12-30 20:10:12.743');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccp002bi5ps84udim3h', 'Bank Indonesia', 'bank-indonesia', false, '2026-12-30 20:10:12.745');
INSERT INTO "tags" ("id", "name", "slug", "proposed", "created_at") VALUES ('cmyakkccq002ci5pse0xph6of', 'Inflasi', 'inflasi', false, '2026-12-30 20:10:12.747');

-- media (17)
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc5a000pi5psjzhofsas', 'hero-1.jpg', 'image/jpeg', 819, 418, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.478');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc5p000ri5psw2gclcjd', 'hero-2.jpg', 'image/jpeg', 115, 103, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.493');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc64000ti5pszpu0utqp', 'hero-3.jpg', 'image/jpeg', 115, 86, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.509');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc6g000vi5psnwz462ul', 'hero-4.jpg', 'image/jpeg', 115, 87, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.521');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc6t000xi5psmccb0jro', 'latest-1.jpg', 'image/jpeg', 115, 103, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.534');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc75000zi5pst3oxxawc', 'latest-2.jpg', 'image/jpeg', 115, 86, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.546');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc7j0011i5ps9b427gz2', 'latest-3.jpg', 'image/jpeg', 115, 87, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.559');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc810013i5ps1dgoqfxy', 'popular-1.jpg', 'image/jpeg', 79, 83, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.578');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc8f0015i5pszpoub6cz', 'popular-2.jpg', 'image/jpeg', 79, 71, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.592');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc8s0017i5ps4bkd0aof', 'popular-3.jpg', 'image/jpeg', 79, 70, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.604');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc960019i5psmentwdrp', 'popular-4.jpg', 'image/jpeg', 79, 69, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.618');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc9i001bi5psz5vnjr7a', 'popular-5.jpg', 'image/jpeg', 115, 103, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.631');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkc9w001di5psdzu58ysf', 'cat-nasional.jpg', 'image/jpeg', 343, 83, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.644');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkcac001fi5psppjmz7yf', 'cat-daerah.jpg', 'image/jpeg', 302, 83, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.66');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkcaq001hi5ps8owwwf64', 'cat-ekbis.jpg', 'image/jpeg', 288, 83, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.675');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkcb3001ji5psbkkf70sw', 'cat-sport.jpg', 'image/jpeg', 295, 83, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.687');
INSERT INTO "media" ("id", "key", "mime", "width", "height", "alt", "credit", "uploaded_by", "article_id", "created_at") VALUES ('cmyakkcbg001li5psl0z110wa', 'cat-teknologi.jpg', 'image/jpeg', 307, 83, 'Foto ilustrasi GUGAH.CO', 'Dok. GUGAH.CO', 'cmyakkbgn0000i5psb6pgalgb', NULL, '2026-12-30 20:10:12.7');

-- articles (12)
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcfr002qi5psiwpg5xgg', 'umkm-kepri-dapat-angin-segar-dari-program-digitalisasi', 'UMKM Kepri Dapat Angin Segar dari Program Digitalisasi', 'Digitalisasi membuka peluang baru bagi pelaku usaha.', '<p>Pelaku usaha mikro, kecil, dan menengah di Kepulauan Riau mendapat angin segar dari program digitalisasi. Program ini membantu pelaku usaha masuk ke pasar daring dan memperluas jangkauan pembeli.</p>
<p>Peserta memperoleh pelatihan foto produk, pengelolaan toko daring, pencatatan keuangan sederhana, serta strategi pemasaran lewat media sosial.</p>
<p>Dinas terkait berharap program tersebut meningkatkan daya saing UMKM lokal di tengah persaingan pasar yang semakin ketat.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>', 'published', 'cmyakkc45000ai5psvksm06m8', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc7j0011i5ps9b427gz2', '2026-11-14 02:00:00', '2026-11-14 02:00:00', '2026-12-30 20:10:12.855');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcfl002mi5pst6sdqy00', 'dprd-kepri-soroti-program-pembangunan-daerah-2027', 'DPRD Kepri Soroti Program Pembangunan Daerah 2027', 'Program pembangunan daerah menjadi perhatian dewan.', '<p>Dewan Perwakilan Rakyat Daerah Kepulauan Riau menyoroti rencana program pembangunan daerah tahun 2027. Anggota dewan meminta pemerintah memastikan program tepat sasaran dan berdampak langsung bagi masyarakat.</p>
<p>Pembahasan mencakup prioritas infrastruktur, pendidikan, kesehatan, serta pemberdayaan ekonomi masyarakat pesisir dan pulau-pulau kecil.</p>
<p>Dewan juga mendesak transparansi anggaran dan pelaporan berkala pelaksanaan setiap program.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>', 'published', 'cmyakkc3w0006i5psbwj5xw7c', 'cmyakkbw00002i5psfva9s9cs', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc75000zi5pst3oxxawc', '2026-11-15 02:00:00', '2026-11-15 02:00:00', '2026-12-30 20:10:12.849');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcff002ii5ps5mx3scwi', 'polda-kepri-mulai-operasi-zebra-seligi-2026-utamakan-edukasi-dan-keselamatan-berlalu-linta', 'Polda Kepri Mulai Operasi Zebra Seligi 2026, Utamakan Edukasi dan Keselamatan Berlalu Lintas', 'Polda Kepri memulai Operasi Zebra Seligi 2026 dengan mengutamakan edukasi dan keselamatan berlalu lintas bagi pengguna jalan.', '<p>Kepolisian Daerah Kepulauan Riau memulai Operasi Zebra Seligi 2026. Operasi kali ini mengutamakan edukasi kepada pengguna jalan sekaligus menegakkan aturan demi keselamatan berlalu lintas.</p>
<p>Petugas akan ditempatkan di sejumlah ruas jalan rawan pelanggaran dan kecelakaan. Pengendara diajak melengkapi surat kendaraan serta memakai helm dan sabuk keselamatan.</p>
<p>Selain penindakan, kegiatan ini juga diisi sosialisasi ke sekolah dan komunitas pengendara.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>', 'published', 'cmyakkc3r0004i5psiecsw2a4', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc6t000xi5psmccb0jro', '2026-11-16 02:00:00', '2026-11-16 02:00:00', '2026-12-30 20:10:12.844');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkch4003mi5ps464vblrp', 'polda-kepri-mulai-operasi-zebra-seligi-2026', 'Polda Kepri Mulai Operasi Zebra Seligi 2026', 'Operasi mengutamakan edukasi dan keselamatan berlalu lintas.', '<p>Polda Kepulauan Riau menggelar Operasi Zebra Seligi 2026 dengan mengutamakan edukasi dan keselamatan berlalu lintas. Kegiatan dilaksanakan di jalur utama dan titik rawan kecelakaan.</p>
<p>Personel mengingatkan pengendara agar melengkapi administrasi kendaraan dan mematuhi rambu-rambu.</p>
<p>Edukasi menyasar pengendara sepeda motor yang menjadi mayoritas pengguna jalan di daerah.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>', 'published', 'cmyakkc3r0004i5psiecsw2a4', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc5p000ri5psw2gclcjd', '2026-11-16 02:00:00', '2026-11-16 02:00:00', '2026-12-30 20:10:12.905');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcgf0036i5psqwgkkc86', 'gangguan-siak-nasional-layanan-dukcapil-bintan-terganggu', 'Gangguan SIAK Nasional, Layanan Dukcapil Bintan Terganggu', 'Gangguan pada Sistem Informasi Administrasi Kependudukan (SIAK) nasional membuat layanan Dukcapil Bintan terganggu sementara waktu.', '<p>Gangguan pada Sistem Informasi Administrasi Kependudukan nasional membuat layanan Dinas Kependudukan dan Pencatatan Sipil Bintan terganggu. Warga yang hendak mengurus dokumen diminta bersabar dan memantau informasi resmi.</p>
<p>Petugas mencatat permohonan warga untuk dilayani setelah sistem kembali normal. Layanan darurat tetap disiapkan untuk kasus mendesak.</p>
<p>Pemerintah kabupaten menyampaikan permohonan maaf atas ketidaknyamanan yang timbul.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>', 'published', 'cmyakkc3u0005i5ps7yl1gcfl', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc960019i5psmentwdrp', '2026-12-28 02:00:00', '2026-12-28 02:00:00', '2026-12-30 20:10:12.88');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkccu002ei5psw9ttqh1j', 'pemprov-kepri-genjot-pembangunan-infrastruktur-fokus-pada-konektivitas-dan-pelayanan-publi', 'Pemprov Kepri Genjot Pembangunan Infrastruktur, Fokus pada Konektivitas dan Pelayanan Publik', 'Pemerintah Provinsi Kepulauan Riau terus mempercepat pembangunan infrastruktur strategis guna mendukung pertumbuhan ekonomi daerah...', '<p>Pemerintah Provinsi Kepulauan Riau terus mempercepat pembangunan infrastruktur strategis guna mendukung pertumbuhan ekonomi daerah. Fokus utama tahun ini adalah konektivitas antarpulau serta peningkatan kualitas pelayanan publik di seluruh kabupaten dan kota.</p>
<p>Menurut keterangan pemerintah daerah, sejumlah ruas jalan utama, pelabuhan penyeberangan, dan fasilitas layanan publik menjadi prioritas. Proyek tersebut diharapkan memangkas biaya logistik dan mempermudah mobilitas warga sehari-hari.</p>
<p>Selain infrastruktur fisik, digitalisasi layanan publik juga terus didorong. Warga diminta memanfaatkan kanal daring untuk pengurusan administrasi agar lebih hemat waktu dan biaya.</p>
<p>Pemerintah daerah menegaskan pelaksanaan proyek akan dievaluasi secara berkala dan melibatkan masyarakat dalam pengawasan.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>', 'published', 'cmyakkc3u0005i5ps7yl1gcfl', 'cmyakkbw00002i5psfva9s9cs', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc5a000pi5psjzhofsas', '2026-12-29 02:00:00', '2026-12-29 02:00:00', '2026-12-30 20:10:12.75');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcg3002yi5psmerc2stu', 'dari-wacana-jadi-kebijakan-rakyat-kepri-diajak-bicara', 'Dari Wacana Jadi Kebijakan, Rakyat Kepri Diajak Bicara?', 'Partisipasi publik dalam penyusunan kebijakan di Kepri menjadi sorotan, terutama soal seberapa luas ruang dialog yang dibuka untuk warga.', '<p>Partisipasi publik dalam penyusunan kebijakan di Kepulauan Riau kembali menjadi sorotan. Warga berharap ruang dialog tidak berhenti pada seremonial, tetapi berlanjut sampai tahap evaluasi.</p>
<p>Sejumlah organisasi masyarakat sipil mendorong pemerintah membuka kanal masukan yang mudah diakses, termasuk bagi warga di daerah kepulauan.</p>
<p>Mereka menilai kebijakan yang lahir dari proses partisipatif biasanya lebih diterima dan lebih mudah dijalankan di lapangan.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>', 'published', 'cmyakkc3w0006i5psbwj5xw7c', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc8f0015i5pszpoub6cz', '2026-12-29 02:00:00', '2026-12-29 02:00:00', '2026-12-30 20:10:12.868');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcg90032i5psvvvihg1y', 'serangan-siber-24-desember-di-singapura-dan-gangguan-dukcapil-di-kepri', 'Serangan Siber 24 Desember di Singapura dan Gangguan Dukcapil di Kepri', 'Insiden serangan siber di Singapura pada 24 Desember dikaitkan dengan gangguan layanan kependudukan di sejumlah daerah Kepri.', '<p>Insiden serangan siber yang menerpa sejumlah layanan digital di Singapura pada 24 Desember disebut berkaitan dengan gangguan layanan kependudukan di Kepri. Pemerintah daerah terus berkoordinasi dengan pengelola sistem pusat.</p>
<p>Petugas layanan di lapangan menyiapkan skema manual sementara agar warga tetap dapat mengurus dokumen penting.</p>
<p>Pakar keamanan siber menekankan pentingnya pencadangan data, pemantauan lalu lintas jaringan, dan pembaruan sistem secara rutin.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>', 'published', 'cmyakkc49000ci5psmyfrz7mn', 'cmyakkbw00002i5psfva9s9cs', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc8s0017i5ps4bkd0aof', '2026-12-29 02:00:00', '2026-12-29 02:00:00', '2026-12-30 20:10:12.873');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', 'kemenhub-pastikan-kesiapan-transportasi-jelang-tahun-baru', 'Kemenhub Pastikan Kesiapan Transportasi Jelang Tahun Baru', 'Kementerian Perhubungan memastikan kesiapan sarana dan prasarana transportasi menghadapi lonjakan pergerakan masyarakat menjelang Tahun Baru.', '<p>Kementerian Perhubungan memastikan kesiapan transportasi menjelang libur Tahun Baru. Pemeriksaan sarana, penambahan jadwal, dan posko pengamanan disiapkan di simpul-simpul perjalanan utama.</p>
<p>Operator diimbau memastikan aspek keselamatan, kenyamanan, dan keterjangkauan tarif bagi penumpang.</p>
<p>Masyarakat diimbau merencanakan perjalanan lebih awal dan memantau informasi cuaca.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>', 'published', 'cmyakkc3r0004i5psiecsw2a4', 'cmyakkbw00002i5psfva9s9cs', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc9i001bi5psz5vnjr7a', '2026-12-29 02:00:00', '2026-12-29 02:00:00', '2026-12-30 20:10:12.886');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcgt003ei5pso35vizbm', 'pemerintah-perkuat-layanan-publik-digital-untuk-masyarakat', 'Pemerintah Perkuat Layanan Publik Digital untuk Masyarakat', 'Pemerintah memperkuat layanan publik digital agar proses administrasi lebih cepat, mudah, dan transparan bagi masyarakat.', '<p>Pemerintah memperkuat layanan publik digital untuk masyarakat. Integrasi antarsistem dan penyederhanaan alur layanan menjadi fokus agar proses administrasi lebih cepat dan transparan.</p>
<p>Masyarakat akan memperoleh akses informasi status permohonan serta kanal pengaduan yang responsif.</p>
<p>Penguatan keamanan data menjadi bagian penting dari pengembangan layanan tersebut.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>', 'published', 'cmyakkc3r0004i5psiecsw2a4', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc5a000pi5psjzhofsas', '2026-12-29 02:00:00', '2026-12-29 02:00:00', '2026-12-30 20:10:12.893');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcgz003ii5psnddrkwfw', 'bi-ekonomi-indonesia-tetap-solid-di-2026', 'BI: Ekonomi Indonesia Tetap Solid di 2026', 'Bank Indonesia menilai ekonomi Indonesia tetap solid di 2026, ditopang permintaan domestik dan pengendalian inflasi yang terjaga.', '<p>Bank Indonesia menilai kondisi ekonomi Indonesia tetap solid di 2026. Permintaan domestik yang terjaga serta inflasi yang terkendali menopang ketahanan ekonomi nasional.</p>
<p>Bank sentral akan terus mencermati risiko global dan memperkuat koordinasi kebijakan dengan pemerintah.</p>
<p>Pelaku usaha diminta memanfaatkan momentum tersebut untuk menjaga iklim investasi.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>', 'published', 'cmyakkc45000ai5psvksm06m8', 'cmyakkbw00002i5psfva9s9cs', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc5a000pi5psjzhofsas', '2026-12-29 02:00:00', '2026-12-29 02:00:00', '2026-12-30 20:10:12.9');
INSERT INTO "articles" ("id", "slug", "title", "excerpt", "body", "status", "category_id", "author_id", "editor_id", "cover_media_id", "published_at", "created_at", "updated_at") VALUES ('cmyakkcfy002ui5psj7i6gohs', 'tiga-gangguan-digital-dalam-tiga-hari-warga-kepri-perlu-kepastian-soal-data-kependudukan', 'Tiga Gangguan Digital dalam Tiga Hari, Warga Kepri Perlu Kepastian soal Data Kependudukan', 'Tiga gangguan layanan digital dalam tiga hari membuat warga Kepri membutuhkan kepastian soal keamanan dan keabsahan data kependudukan mereka.', '<p>Tiga gangguan layanan digital yang terjadi dalam tiga hari terakhir membuat warga Kepulauan Riau membutuhkan kepastian soal data kependudukan mereka. Gangguan berdampak pada layanan administrasi di sejumlah daerah.</p>
<p>Warga mengeluhkan proses pengurusan dokumen menjadi tertunda. Mereka meminta pemerintah dan pengelola layanan menjelaskan penyebab gangguan serta menjamin keamanan data.</p>
<p>Pengamat teknologi informasi menilai perlu ada audit berkala dan mitigasi risiko pada sistem layanan publik yang terhubung ke basis data kependudukan.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>
<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>
<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>
<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>
<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>
<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>
<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>
<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>', 'published', 'cmyakkc49000ci5psmyfrz7mn', 'cmyakkbw00002i5psfva9s9cs', 'cmyakkbog0001i5ps5xsh03vk', 'cmyakkc810013i5ps1dgoqfxy', '2026-12-30 01:10:11.083', '2026-12-30 01:10:11.083', '2026-12-30 20:10:12.862');

-- article_tags (36)
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkccu002ei5psw9ttqh1j', 'cmyakkcbi001mi5psmfjogg9k');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkccu002ei5psw9ttqh1j', 'cmyakkcbl001ni5psq1rimoil');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkccu002ei5psw9ttqh1j', 'cmyakkcbn001oi5ps4s45igz8');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkccu002ei5psw9ttqh1j', 'cmyakkcbo001pi5psyivvkfzj');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcff002ii5ps5mx3scwi', 'cmyakkcbq001qi5pslwdo12k5');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcff002ii5ps5mx3scwi', 'cmyakkcbr001ri5pse9fuk5lv');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcff002ii5ps5mx3scwi', 'cmyakkcbs001si5psy5aaz56l');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfl002mi5pst6sdqy00', 'cmyakkcbn001oi5ps4s45igz8');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfl002mi5pst6sdqy00', 'cmyakkcbu001ti5ps99ws0kci');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfl002mi5pst6sdqy00', 'cmyakkcbv001ui5ps6h202x65');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfr002qi5psiwpg5xgg', 'cmyakkcbx001vi5ps44py4x4v');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfr002qi5psiwpg5xgg', 'cmyakkcbz001wi5ps9np0zpwb');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfr002qi5psiwpg5xgg', 'cmyakkcc0001xi5psexqxfr0w');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfy002ui5psj7i6gohs', 'cmyakkcc2001yi5psg7qgzvwz');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfy002ui5psj7i6gohs', 'cmyakkcc4001zi5pszsvrgziw');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcfy002ui5psj7i6gohs', 'cmyakkcc60020i5pspucufs60');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcg3002yi5psmerc2stu', 'cmyakkcbi001mi5psmfjogg9k');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcg3002yi5psmerc2stu', 'cmyakkcc70021i5pssojb8lhk');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcg3002yi5psmerc2stu', 'cmyakkcc90022i5psf1wyz9py');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcg90032i5psvvvihg1y', 'cmyakkcc2001yi5psg7qgzvwz');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcg90032i5psvvvihg1y', 'cmyakkcc4001zi5pszsvrgziw');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcg90032i5psvvvihg1y', 'cmyakkcca0023i5ps6ydllbzv');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgf0036i5psqwgkkc86', 'cmyakkcca0023i5ps6ydllbzv');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgf0036i5psqwgkkc86', 'cmyakkccc0024i5ps35y0eznf');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgf0036i5psqwgkkc86', 'cmyakkccd0025i5ps8h10au1g');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', 'cmyakkccf0026i5psngtqju4e');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', 'cmyakkcch0027i5psm9o44li6');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', 'cmyakkccj0028i5psnaud6pt9');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgt003ei5pso35vizbm', 'cmyakkcc60020i5pspucufs60');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgt003ei5pso35vizbm', 'cmyakkccl0029i5ps98m7e9tf');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgt003ei5pso35vizbm', 'cmyakkccn002ai5psdotvj6nu');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgz003ii5psnddrkwfw', 'cmyakkcc0001xi5psexqxfr0w');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgz003ii5psnddrkwfw', 'cmyakkccp002bi5ps84udim3h');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkcgz003ii5psnddrkwfw', 'cmyakkccq002ci5pse0xph6of');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkch4003mi5ps464vblrp', 'cmyakkcbq001qi5pslwdo12k5');
INSERT INTO "article_tags" ("article_id", "tag_id") VALUES ('cmyakkch4003mi5ps464vblrp', 'cmyakkcbr001ri5pse9fuk5lv');

-- placements (20)
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchd003pi5psp3iqnnxb', 'headline', 'cmyakkccu002ei5psw9ttqh1j', NULL, 0, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.913');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchd003qi5pslsv354pr', 'headline', 'cmyakkch4003mi5ps464vblrp', NULL, 1, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.913');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchd003ri5psac1vjq5b', 'headline', 'cmyakkcfl002mi5pst6sdqy00', NULL, 2, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.913');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchd003si5psii19rb6b', 'headline', 'cmyakkcfr002qi5psiwpg5xgg', NULL, 3, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.913');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchg003ti5psbflez2m6', 'latest', 'cmyakkcff002ii5ps5mx3scwi', NULL, 0, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.917');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchg003ui5psj6by81g9', 'latest', 'cmyakkcfl002mi5pst6sdqy00', NULL, 1, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.917');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchg003vi5ps7g27wr52', 'latest', 'cmyakkcfr002qi5psiwpg5xgg', NULL, 2, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.917');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchj003wi5psqd475q5h', 'breaking', 'cmyakkcgt003ei5pso35vizbm', NULL, 0, '2026-12-29 20:10:12.911', '2027-01-13 20:10:12.911', '2026-12-30 20:10:12.919');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchj003xi5ps5lyoy8eh', 'breaking', 'cmyakkcgl003ai5ps3r4xb0rs', NULL, 1, '2026-12-29 20:10:12.911', '2027-01-13 20:10:12.911', '2026-12-30 20:10:12.919');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchj003yi5psnipsacj6', 'breaking', 'cmyakkcgz003ii5psnddrkwfw', NULL, 2, '2026-12-29 20:10:12.911', '2027-01-13 20:10:12.911', '2026-12-30 20:10:12.919');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchm003zi5ps5fg01z69', 'recommendation', 'cmyakkcg3002yi5psmerc2stu', NULL, 0, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.922');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchm0040i5psuuaj33le', 'recommendation', 'cmyakkccu002ei5psw9ttqh1j', NULL, 1, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.922');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchm0041i5ps3e5deu1y', 'recommendation', 'cmyakkcfy002ui5psj7i6gohs', NULL, 2, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.922');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchm0042i5pss1zg42u2', 'recommendation', 'cmyakkcg90032i5psvvvihg1y', NULL, 3, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.922');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkcho0044i5psx3835yb7', 'story', NULL, NULL, 0, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.925');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchr0046i5ps8vhy7e28', 'story', 'cmyakkccu002ei5psw9ttqh1j', 'cmyakkc3u0005i5ps7yl1gcfl', 1, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.927');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkcht0048i5psdv6bu26j', 'story', 'cmyakkcff002ii5ps5mx3scwi', 'cmyakkc3r0004i5psiecsw2a4', 2, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.929');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchu004ai5psipbpfcqi', 'story', 'cmyakkcfl002mi5pst6sdqy00', 'cmyakkc3w0006i5psbwj5xw7c', 3, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.931');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchw004ci5psj9jto88o', 'story', 'cmyakkcfr002qi5psiwpg5xgg', 'cmyakkc45000ai5psvksm06m8', 4, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.933');
INSERT INTO "placements" ("id", "type", "article_id", "category_id", "position", "starts_at", "ends_at", "created_at") VALUES ('cmyakkchy004ei5psqezir43o', 'story', 'cmyakkcfy002ui5psj7i6gohs', 'cmyakkc49000ci5psmyfrz7mn', 5, '2026-12-29 20:10:12.911', NULL, '2026-12-30 20:10:12.934');

-- article_views (84)
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-24', 8);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-24', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-24', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-24', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-24', 84);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-24', 67);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-24', 56);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-24', 42);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-24', 31);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-24', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-24', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-24', 3);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-25', 9);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-25', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-25', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-25', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-25', 90);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-25', 71);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-25', 60);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-25', 45);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-25', 34);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-25', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-25', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-25', 3);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-26', 10);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-26', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-26', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-26', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-26', 96);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-26', 76);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-26', 64);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-26', 48);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-26', 36);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-26', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-26', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-26', 3);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-27', 10);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-27', 7);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-27', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-27', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-27', 102);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-27', 81);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-27', 68);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-27', 51);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-27', 38);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-27', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-27', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-27', 3);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-28', 11);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-28', 7);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-28', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-28', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-28', 108);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-28', 86);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-28', 72);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-28', 54);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-28', 41);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-28', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-28', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-28', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-29', 11);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-29', 8);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-29', 7);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-29', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-29', 114);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-29', 90);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-29', 76);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-29', 57);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-29', 43);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-29', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-29', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-29', 4);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkccu002ei5psw9ttqh1j', '2026-12-30', 12);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcff002ii5ps5mx3scwi', '2026-12-30', 8);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfl002mi5pst6sdqy00', '2026-12-30', 7);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfr002qi5psiwpg5xgg', '2026-12-30', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcfy002ui5psj7i6gohs', '2026-12-30', 120);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg3002yi5psmerc2stu', '2026-12-30', 95);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcg90032i5psvvvihg1y', '2026-12-30', 80);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgf0036i5psqwgkkc86', '2026-12-30', 60);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgl003ai5ps3r4xb0rs', '2026-12-30', 45);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgt003ei5pso35vizbm', '2026-12-30', 6);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkcgz003ii5psnddrkwfw', '2026-12-30', 5);
INSERT INTO "article_views" ("article_id", "date", "count") VALUES ('cmyakkch4003mi5ps464vblrp', '2026-12-30', 4);

-- revisions (12)
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcfb002gi5psixl1y2rv', 'cmyakkccu002ei5psw9ttqh1j', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Pemerintah Provinsi Kepulauan Riau terus mempercepat pembangunan infrastruktur strategis guna mendukung pertumbuhan ekonomi daerah. Fokus utama tahun ini adalah konektivitas antarpulau serta peningkatan kualitas pelayanan publik di seluruh kabupaten dan kota.</p>\n<p>Menurut keterangan pemerintah daerah, sejumlah ruas jalan utama, pelabuhan penyeberangan, dan fasilitas layanan publik menjadi prioritas. Proyek tersebut diharapkan memangkas biaya logistik dan mempermudah mobilitas warga sehari-hari.</p>\n<p>Selain infrastruktur fisik, digitalisasi layanan publik juga terus didorong. Warga diminta memanfaatkan kanal daring untuk pengurusan administrasi agar lebih hemat waktu dan biaya.</p>\n<p>Pemerintah daerah menegaskan pelaksanaan proyek akan dievaluasi secara berkala dan melibatkan masyarakat dalam pengawasan.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>", "title": "Pemprov Kepri Genjot Pembangunan Infrastruktur, Fokus pada Konektivitas dan Pelayanan Publik", "status": "published", "excerpt": "Pemerintah Provinsi Kepulauan Riau terus mempercepat pembangunan infrastruktur strategis guna mendukung pertumbuhan ekonomi daerah..."}', 'Terbit perdana', '2026-12-30 20:10:12.839');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcfi002ki5pszwqr0lxj', 'cmyakkcff002ii5ps5mx3scwi', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Kepolisian Daerah Kepulauan Riau memulai Operasi Zebra Seligi 2026. Operasi kali ini mengutamakan edukasi kepada pengguna jalan sekaligus menegakkan aturan demi keselamatan berlalu lintas.</p>\n<p>Petugas akan ditempatkan di sejumlah ruas jalan rawan pelanggaran dan kecelakaan. Pengendara diajak melengkapi surat kendaraan serta memakai helm dan sabuk keselamatan.</p>\n<p>Selain penindakan, kegiatan ini juga diisi sosialisasi ke sekolah dan komunitas pengendara.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>", "title": "Polda Kepri Mulai Operasi Zebra Seligi 2026, Utamakan Edukasi dan Keselamatan Berlalu Lintas", "status": "published", "excerpt": "Polda Kepri memulai Operasi Zebra Seligi 2026 dengan mengutamakan edukasi dan keselamatan berlalu lintas bagi pengguna jalan."}', 'Terbit perdana', '2026-12-30 20:10:12.847');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcfp002oi5ps2nd8ltr1', 'cmyakkcfl002mi5pst6sdqy00', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Dewan Perwakilan Rakyat Daerah Kepulauan Riau menyoroti rencana program pembangunan daerah tahun 2027. Anggota dewan meminta pemerintah memastikan program tepat sasaran dan berdampak langsung bagi masyarakat.</p>\n<p>Pembahasan mencakup prioritas infrastruktur, pendidikan, kesehatan, serta pemberdayaan ekonomi masyarakat pesisir dan pulau-pulau kecil.</p>\n<p>Dewan juga mendesak transparansi anggaran dan pelaporan berkala pelaksanaan setiap program.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>", "title": "DPRD Kepri Soroti Program Pembangunan Daerah 2027", "status": "published", "excerpt": "Program pembangunan daerah menjadi perhatian dewan."}', 'Terbit perdana', '2026-12-30 20:10:12.853');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcfw002si5ps5uafhy9w', 'cmyakkcfr002qi5psiwpg5xgg', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Pelaku usaha mikro, kecil, dan menengah di Kepulauan Riau mendapat angin segar dari program digitalisasi. Program ini membantu pelaku usaha masuk ke pasar daring dan memperluas jangkauan pembeli.</p>\n<p>Peserta memperoleh pelatihan foto produk, pengelolaan toko daring, pencatatan keuangan sederhana, serta strategi pemasaran lewat media sosial.</p>\n<p>Dinas terkait berharap program tersebut meningkatkan daya saing UMKM lokal di tengah persaingan pasar yang semakin ketat.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>", "title": "UMKM Kepri Dapat Angin Segar dari Program Digitalisasi", "status": "published", "excerpt": "Digitalisasi membuka peluang baru bagi pelaku usaha."}', 'Terbit perdana', '2026-12-30 20:10:12.86');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcg1002wi5pst8zz9pmo', 'cmyakkcfy002ui5psj7i6gohs', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Tiga gangguan layanan digital yang terjadi dalam tiga hari terakhir membuat warga Kepulauan Riau membutuhkan kepastian soal data kependudukan mereka. Gangguan berdampak pada layanan administrasi di sejumlah daerah.</p>\n<p>Warga mengeluhkan proses pengurusan dokumen menjadi tertunda. Mereka meminta pemerintah dan pengelola layanan menjelaskan penyebab gangguan serta menjamin keamanan data.</p>\n<p>Pengamat teknologi informasi menilai perlu ada audit berkala dan mitigasi risiko pada sistem layanan publik yang terhubung ke basis data kependudukan.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>", "title": "Tiga Gangguan Digital dalam Tiga Hari, Warga Kepri Perlu Kepastian soal Data Kependudukan", "status": "published", "excerpt": "Tiga gangguan layanan digital dalam tiga hari membuat warga Kepri membutuhkan kepastian soal keamanan dan keabsahan data kependudukan mereka."}', 'Terbit perdana', '2026-12-30 20:10:12.866');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcg70030i5psvih215m5', 'cmyakkcg3002yi5psmerc2stu', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Partisipasi publik dalam penyusunan kebijakan di Kepulauan Riau kembali menjadi sorotan. Warga berharap ruang dialog tidak berhenti pada seremonial, tetapi berlanjut sampai tahap evaluasi.</p>\n<p>Sejumlah organisasi masyarakat sipil mendorong pemerintah membuka kanal masukan yang mudah diakses, termasuk bagi warga di daerah kepulauan.</p>\n<p>Mereka menilai kebijakan yang lahir dari proses partisipatif biasanya lebih diterima dan lebih mudah dijalankan di lapangan.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>", "title": "Dari Wacana Jadi Kebijakan, Rakyat Kepri Diajak Bicara?", "status": "published", "excerpt": "Partisipasi publik dalam penyusunan kebijakan di Kepri menjadi sorotan, terutama soal seberapa luas ruang dialog yang dibuka untuk warga."}', 'Terbit perdana', '2026-12-30 20:10:12.871');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcgd0034i5ps6t1yaoq6', 'cmyakkcg90032i5psvvvihg1y', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Insiden serangan siber yang menerpa sejumlah layanan digital di Singapura pada 24 Desember disebut berkaitan dengan gangguan layanan kependudukan di Kepri. Pemerintah daerah terus berkoordinasi dengan pengelola sistem pusat.</p>\n<p>Petugas layanan di lapangan menyiapkan skema manual sementara agar warga tetap dapat mengurus dokumen penting.</p>\n<p>Pakar keamanan siber menekankan pentingnya pencadangan data, pemantauan lalu lintas jaringan, dan pembaruan sistem secara rutin.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>", "title": "Serangan Siber 24 Desember di Singapura dan Gangguan Dukcapil di Kepri", "status": "published", "excerpt": "Insiden serangan siber di Singapura pada 24 Desember dikaitkan dengan gangguan layanan kependudukan di sejumlah daerah Kepri."}', 'Terbit perdana', '2026-12-30 20:10:12.878');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcgj0038i5psw6mxry38', 'cmyakkcgf0036i5psqwgkkc86', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Gangguan pada Sistem Informasi Administrasi Kependudukan nasional membuat layanan Dinas Kependudukan dan Pencatatan Sipil Bintan terganggu. Warga yang hendak mengurus dokumen diminta bersabar dan memantau informasi resmi.</p>\n<p>Petugas mencatat permohonan warga untuk dilayani setelah sistem kembali normal. Layanan darurat tetap disiapkan untuk kasus mendesak.</p>\n<p>Pemerintah kabupaten menyampaikan permohonan maaf atas ketidaknyamanan yang timbul.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>", "title": "Gangguan SIAK Nasional, Layanan Dukcapil Bintan Terganggu", "status": "published", "excerpt": "Gangguan pada Sistem Informasi Administrasi Kependudukan (SIAK) nasional membuat layanan Dukcapil Bintan terganggu sementara waktu."}', 'Terbit perdana', '2026-12-30 20:10:12.884');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcgp003ci5pstbftavf0', 'cmyakkcgl003ai5ps3r4xb0rs', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Kementerian Perhubungan memastikan kesiapan transportasi menjelang libur Tahun Baru. Pemeriksaan sarana, penambahan jadwal, dan posko pengamanan disiapkan di simpul-simpul perjalanan utama.</p>\n<p>Operator diimbau memastikan aspek keselamatan, kenyamanan, dan keterjangkauan tarif bagi penumpang.</p>\n<p>Masyarakat diimbau merencanakan perjalanan lebih awal dan memantau informasi cuaca.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>", "title": "Kemenhub Pastikan Kesiapan Transportasi Jelang Tahun Baru", "status": "published", "excerpt": "Kementerian Perhubungan memastikan kesiapan sarana dan prasarana transportasi menghadapi lonjakan pergerakan masyarakat menjelang Tahun Baru."}', 'Terbit perdana', '2026-12-30 20:10:12.89');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcgx003gi5pscgspn68r', 'cmyakkcgt003ei5pso35vizbm', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Pemerintah memperkuat layanan publik digital untuk masyarakat. Integrasi antarsistem dan penyederhanaan alur layanan menjadi fokus agar proses administrasi lebih cepat dan transparan.</p>\n<p>Masyarakat akan memperoleh akses informasi status permohonan serta kanal pengaduan yang responsif.</p>\n<p>Penguatan keamanan data menjadi bagian penting dari pengembangan layanan tersebut.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>", "title": "Pemerintah Perkuat Layanan Publik Digital untuk Masyarakat", "status": "published", "excerpt": "Pemerintah memperkuat layanan publik digital agar proses administrasi lebih cepat, mudah, dan transparan bagi masyarakat."}', 'Terbit perdana', '2026-12-30 20:10:12.898');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkch3003ki5psfrvuim6g', 'cmyakkcgz003ii5psnddrkwfw', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Bank Indonesia menilai kondisi ekonomi Indonesia tetap solid di 2026. Permintaan domestik yang terjaga serta inflasi yang terkendali menopang ketahanan ekonomi nasional.</p>\n<p>Bank sentral akan terus mencermati risiko global dan memperkuat koordinasi kebijakan dengan pemerintah.</p>\n<p>Pelaku usaha diminta memanfaatkan momentum tersebut untuk menjaga iklim investasi.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>", "title": "BI: Ekonomi Indonesia Tetap Solid di 2026", "status": "published", "excerpt": "Bank Indonesia menilai ekonomi Indonesia tetap solid di 2026, ditopang permintaan domestik dan pengendalian inflasi yang terjaga."}', 'Terbit perdana', '2026-12-30 20:10:12.903');
INSERT INTO "revisions" ("id", "article_id", "user_id", "snapshot", "note", "created_at") VALUES ('cmyakkcha003oi5pseg5aepp3', 'cmyakkch4003mi5ps464vblrp', 'cmyakkbog0001i5ps5xsh03vk', '{"body": "<p>Polda Kepulauan Riau menggelar Operasi Zebra Seligi 2026 dengan mengutamakan edukasi dan keselamatan berlalu lintas. Kegiatan dilaksanakan di jalur utama dan titik rawan kecelakaan.</p>\n<p>Personel mengingatkan pengendara agar melengkapi administrasi kendaraan dan mematuhi rambu-rambu.</p>\n<p>Edukasi menyasar pengendara sepeda motor yang menjadi mayoritas pengguna jalan di daerah.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>\n<p>Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.</p>\n<p>Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.</p>\n<p>Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.</p>\n<p>Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.</p>\n<p>Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.</p>\n<p>Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.</p>\n<p>Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.</p>", "title": "Polda Kepri Mulai Operasi Zebra Seligi 2026", "status": "published", "excerpt": "Operasi mengutamakan edukasi dan keselamatan berlalu lintas."}', 'Terbit perdana', '2026-12-30 20:10:12.91');

-- pages (7)
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('disclaimer', 'Disclaimer', '<p>Isi berita, opini, dan tautan pihak ketiga di GUGAH.CO disajikan untuk kepentingan informasi publik. Redaksi tidak bertanggung jawab atas perubahan isi situs lain yang ditautkan.</p><p>Iklan dan konten bersponsor akan diberi label yang jelas.</p>', '2026-12-30 20:10:13.072');
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('iklan', 'Pasang Iklan', '<p>GUGAH.CO menyediakan slot iklan di halaman publik. Informasi jenis slot, ukuran, tarif, dan kontak bagian iklan akan diumumkan di halaman ini.</p><p>Setiap iklan berbayar diberi label sesuai ketentuan periklanan dan Pedoman Pemberitaan Media Siber.</p>', '2026-12-30 20:10:13.073');
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('kebijakan-privasi', 'Kebijakan Privasi', '<p>GUGAH.CO menghormati pelindungan data pribadi pembaca sesuai UU 27/2022. Kami mengumpulkan data paling terbatas yang diperlukan untuk mengukur pembaca dan meningkatkan layanan, misalnya jumlah kunjungan halaman.</p><p>Data tidak dijual kepada pihak ketiga. Permintaan terkait data pribadi dapat dikirim ke kanal kontak resmi redaksi.</p>', '2026-12-30 20:10:13.07');
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('kontak', 'Kontak', '<p><strong>PT. Tarekah Hade Rancage</strong><br>Jalan Ganda Negara No. 17, RT 17 RW 09, Kelurahan Nagri Kidul, Kabupaten Purwakarta, Jawa Barat 41111</p><p>Email: <a href="mailto:redaksi@gugah.co">redaksi@gugah.co</a><br>WhatsApp: <a href="https://wa.me/628788810980">0878-8881-0980</a></p><p>YouTube: <a href="https://www.youtube.com/@GUGAHCO">@GUGAHCO</a><br>Instagram: <a href="https://www.instagram.com/gugahco/">@gugahco</a><br>TikTok: <a href="https://www.tiktok.com/@gugahco">@gugahco</a></p><p>Untuk hak jawab, koreksi berita, atau kerja sama iklan, tulis subjek yang jelas pada pesan Anda.</p>', '2026-12-30 20:10:13.082');
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('pedoman-media', 'Pedoman Media Siber', '<p>GUGAH.CO berpedoman pada Pedoman Pemberitaan Media Siber, termasuk kewajiban melakukan verifikasi, menyajikan berita berimbang, serta membuka ruang hak jawab dan hak koreksi bagi pihak yang diberitakan.</p><p>Setiap koreksi ditandai secara jelas dan dicatat dalam riwayat revisi artikel.</p>', '2026-12-30 20:10:13.08');
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('redaksi', 'Redaksi', '<p>Susunan redaksi GUGAH.CO meliputi Pemimpin Redaksi, Dewan Redaksi, Editor, Penulis, dan Kontributor. Nama-nama personel redaksi akan ditampilkan di halaman ini.</p><p>Redaksi dapat dihubungi melalui kanal kontak resmi yang tercantum di footer situs.</p>', '2026-12-30 20:10:13.077');
INSERT INTO "pages" ("slug", "title", "body", "updated_at") VALUES ('tentang-kami', 'Tentang Kami', '<p>GUGAH.CO adalah portal berita yang menyajikan informasi aktual, terpercaya, dan inspiratif. Kami menghadirkan kabar daerah, nasional, politik, hukum, pendidikan, ekonomi, olahraga, hiburan, gaya hidup, dan teknologi.</p><p>Kami berkomitmen pada kerja jurnalistik yang verifikatif dan berpedoman pada Kode Etik Jurnalistik serta Pedoman Pemberitaan Media Siber.</p>', '2026-12-30 20:10:13.075');


-- Kolom id: isi otomatis (pengganti cuid Prisma).
ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "sessions" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "categories" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "articles" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "tags" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "media" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "placements" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "revisions" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "audit_logs" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;
ALTER TABLE "comments" ALTER COLUMN "id" SET DEFAULT (gen_random_uuid())::text;

-- updated_at diisi otomatis saat baris diubah.
ALTER TABLE "articles" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "pages" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;
CREATE OR REPLACE FUNCTION gugah_set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS articles_set_updated_at ON "articles";
CREATE TRIGGER articles_set_updated_at BEFORE UPDATE ON "articles"
  FOR EACH ROW EXECUTE FUNCTION gugah_set_updated_at();
DROP TRIGGER IF EXISTS pages_set_updated_at ON "pages";
CREATE TRIGGER pages_set_updated_at BEFORE UPDATE ON "pages"
  FOR EACH ROW EXECUTE FUNCTION gugah_set_updated_at();

-- Fungsi pencarian full-text (dipanggil aplikasi lewat RPC).
CREATE OR REPLACE FUNCTION gugah_search_articles(q text, lim int DEFAULT 30)
RETURNS TABLE (id text, rank real)
LANGUAGE sql STABLE AS $$
  SELECT a.id, ts_rank(a.search_vector, websearch_to_tsquery('indonesian', q)) AS rank
  FROM articles a
  WHERE a.status IN ('published', 'scheduled')
    AND a.published_at <= now()
    AND a.search_vector @@ websearch_to_tsquery('indonesian', q)
  ORDER BY rank DESC, a.published_at DESC NULLS LAST
  LIMIT GREATEST(1, LEAST(lim, 100));
$$;

-- Fungsi berita terpopuler (jumlah baca sejak tanggal tertentu).
CREATE OR REPLACE FUNCTION gugah_popular_articles(since date, lim int DEFAULT 12)
RETURNS TABLE (article_id text, total bigint)
LANGUAGE sql STABLE AS $$
  SELECT v.article_id, SUM(v.count)::bigint AS total
  FROM article_views v
  WHERE v.date >= since
  GROUP BY v.article_id
  ORDER BY total DESC
  LIMIT GREATEST(1, LEAST(lim, 50));
$$;

-- Fungsi catat satu kunjungan artikel (upsert jumlah baca harian, zona WIB).
CREATE OR REPLACE FUNCTION gugah_record_view(p_slug text) RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE
  v_id text;
  v_date date;
BEGIN
  SELECT id INTO v_id FROM articles
   WHERE slug = p_slug AND status IN ('published', 'scheduled') AND published_at <= now()
   LIMIT 1;
  IF v_id IS NULL THEN
    RETURN false;
  END IF;
  v_date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  INSERT INTO article_views (article_id, date, count) VALUES (v_id, v_date, 1)
  ON CONFLICT (article_id, date) DO UPDATE SET count = article_views.count + 1;
  RETURN true;
END $$;

-- Penghitung pembaca realtime (live readers).
CREATE TABLE IF NOT EXISTS "live_readers" (
    "visitor_id" TEXT NOT NULL,
    "article_id" TEXT,
    "page" TEXT NOT NULL DEFAULT '/',
    "device" TEXT NOT NULL DEFAULT 'Desktop',
    "last_seen" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "live_readers_pkey" PRIMARY KEY ("visitor_id")
);
CREATE INDEX IF NOT EXISTS "live_readers_last_seen_idx" ON "live_readers"("last_seen");
CREATE INDEX IF NOT EXISTS "live_readers_article_idx" ON "live_readers"("article_id", "last_seen");

DROP FUNCTION IF EXISTS gugah_live_heartbeat(text, text, text);
CREATE OR REPLACE FUNCTION gugah_live_heartbeat(p_visitor text, p_slug text DEFAULT NULL, p_page text DEFAULT '/', p_device text DEFAULT 'Desktop')
RETURNS TABLE (online bigint, article_online bigint)
LANGUAGE plpgsql AS $$
DECLARE
  v_article_id text;
  v_cutoff timestamptz := now() - interval '90 seconds';
  v_stale timestamptz := now() - interval '10 minutes';
BEGIN
  IF p_slug IS NOT NULL AND p_slug <> '' THEN
    SELECT a.id INTO v_article_id
      FROM articles a
     WHERE a.slug = p_slug
       AND a.status IN ('published', 'scheduled')
       AND a.published_at <= now()
     LIMIT 1;
  END IF;

  INSERT INTO live_readers (visitor_id, article_id, page, device, last_seen)
  VALUES (left(coalesce(p_visitor, ''), 64), v_article_id, left(coalesce(p_page, '/'), 200), left(coalesce(nullif(p_device, ''), 'Desktop'), 20), now())
  ON CONFLICT (visitor_id) DO UPDATE
    SET article_id = EXCLUDED.article_id,
        page = EXCLUDED.page,
        device = EXCLUDED.device,
        last_seen = now();

  IF random() < 0.02 THEN
    DELETE FROM live_readers WHERE last_seen < v_stale;
  END IF;

  RETURN QUERY
    SELECT
      (SELECT count(*) FROM live_readers lr WHERE lr.last_seen >= v_cutoff)::bigint,
      (SELECT count(*) FROM live_readers lr
        WHERE lr.last_seen >= v_cutoff AND lr.article_id = v_article_id)::bigint;
END $$;

CREATE OR REPLACE FUNCTION gugah_live_count(p_slug text DEFAULT NULL)
RETURNS TABLE (online bigint, article_online bigint)
LANGUAGE sql STABLE AS $$
  WITH target AS (
    SELECT a.id FROM articles a
     WHERE p_slug IS NOT NULL AND p_slug <> ''
       AND a.slug = p_slug
       AND a.status IN ('published', 'scheduled')
       AND a.published_at <= now()
     LIMIT 1
  )
  SELECT
    (SELECT count(*) FROM live_readers lr WHERE lr.last_seen >= now() - interval '90 seconds')::bigint,
    (SELECT count(*) FROM live_readers lr
      WHERE lr.last_seen >= now() - interval '90 seconds'
        AND lr.article_id = (SELECT id FROM target))::bigint;
$$;

-- Waktu baca per artikel per hari (zona WIB).
CREATE TABLE IF NOT EXISTS "article_read_stats" (
    "article_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "total_seconds" BIGINT NOT NULL DEFAULT 0,
    "max_seconds" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "article_read_stats_pkey" PRIMARY KEY ("article_id", "date"),
    CONSTRAINT "article_read_stats_article_id_fkey" FOREIGN KEY ("article_id")
      REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "article_read_stats_date_idx" ON "article_read_stats"("date");

-- Catat waktu baca (detik). p_new_session = true hanya pada kiriman pertama per kunjungan.
CREATE OR REPLACE FUNCTION gugah_record_read(
  p_slug text,
  p_seconds integer,
  p_new_session boolean DEFAULT true
)
RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE
  v_id text;
  v_date date;
  v_sec integer;
  v_session integer;
BEGIN
  IF p_seconds IS NULL OR p_seconds < 1 THEN
    RETURN false;
  END IF;
  v_sec := LEAST(p_seconds, 7200);
  v_session := CASE WHEN coalesce(p_new_session, true) THEN 1 ELSE 0 END;

  SELECT id INTO v_id FROM articles
   WHERE slug = p_slug AND status IN ('published', 'scheduled') AND published_at <= now()
   LIMIT 1;
  IF v_id IS NULL THEN
    RETURN false;
  END IF;

  v_date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  INSERT INTO article_read_stats (article_id, date, sessions, total_seconds, max_seconds)
  VALUES (v_id, v_date, v_session, v_sec, v_sec)
  ON CONFLICT (article_id, date) DO UPDATE
    SET sessions = article_read_stats.sessions + v_session,
        total_seconds = article_read_stats.total_seconds + EXCLUDED.total_seconds,
        max_seconds = GREATEST(article_read_stats.max_seconds, EXCLUDED.max_seconds);
  RETURN true;
END $$;

-- Ringkasan perangkat pembaca 24 jam terakhir (dari detak pembaca).
CREATE OR REPLACE FUNCTION gugah_reader_devices()
RETURNS TABLE (device text, total bigint)
LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(device, ''), 'Desktop') AS device, count(*)::bigint AS total
    FROM live_readers
   WHERE last_seen >= now() - interval '24 hours'
   GROUP BY 1
   ORDER BY 2 DESC;
$$;

-- Izinkan anon key (VITE_SUPABASE_ANON_KEY) membaca/menulis lewat REST API.
DO $$
DECLARE t text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT USAGE ON SCHEMA public TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
    END LOOP;
  END IF;
END $$;

-- Bucket Storage publik untuk gambar (dipakai aplikasi).
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('media', 'media', true)
    ON CONFLICT (id) DO UPDATE SET public = true;
  END IF;
END $$;

-- Izin unggah/baca/hapus file bucket media lewat anon key.
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "gugah_media_read" ON storage.objects;
    CREATE POLICY "gugah_media_read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'media');
    DROP POLICY IF EXISTS "gugah_media_insert" ON storage.objects;
    CREATE POLICY "gugah_media_insert" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'media');
    DROP POLICY IF EXISTS "gugah_media_update" ON storage.objects;
    CREATE POLICY "gugah_media_update" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = 'media') WITH CHECK (bucket_id = 'media');
    DROP POLICY IF EXISTS "gugah_media_delete" ON storage.objects;
    CREATE POLICY "gugah_media_delete" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = 'media');
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Peringatan: policy storage.objects tidak dibuat (%).', SQLERRM;
END $$;

-- Muat ulang skema PostgREST agar tabel/fungsi baru langsung terbaca.
NOTIFY pgrst, 'reload schema';

COMMIT;
