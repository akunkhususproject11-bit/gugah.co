// Buat satu file SQL siap tempel di Supabase SQL Editor: tabel + trigger + data awal.
// Jalankan setelah database lokal terisi data awal:
//   DATABASE_URL="postgresql://postgres:postgres@localhost:5433/gugah" node scripts/make-supabase-sql.mjs
// Hasil: supabase-setup.sql
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import pg from 'pg';

const require = createRequire(import.meta.url);
const bcrypt = require('bcryptjs');

const PASSWORD = 'Kunci@2026!';
const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/gugah';

// Ambil nilai kolom apa adanya (tanpa konversi zona waktu / objek JSON).
pg.types.setTypeParser(1114, (v) => v); // timestamp
pg.types.setTypeParser(1082, (v) => v); // date
pg.types.setTypeParser(1184, (v) => v); // timestamptz
pg.types.setTypeParser(3802, (v) => v); // jsonb

const client = new pg.Client({ connectionString: dbUrl });
await client.connect();

// 1. DDL dari Prisma (enum, tabel, indeks, foreign key).
const ddl = execFileSync(
  'npx',
  ['prisma', 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', 'prisma/schema.prisma', '--script'],
  { encoding: 'utf8', shell: true }
).trim();

const lit = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};

const hash = bcrypt.hashSync(PASSWORD, 10);

// 2. Urutan tabel mengikuti foreign key.
const tables = [
  ['users', 'SELECT * FROM users ORDER BY created_at, id'],
  ['categories', 'SELECT * FROM categories ORDER BY parent_id IS NOT NULL, sort_order, id'],
  ['tags', 'SELECT * FROM tags ORDER BY created_at, id'],
  ['media', 'SELECT * FROM media ORDER BY created_at, id'],
  ['articles', 'SELECT * FROM articles ORDER BY created_at, id'],
  ['article_tags', 'SELECT * FROM article_tags ORDER BY article_id, tag_id'],
  ['placements', 'SELECT * FROM placements ORDER BY created_at, id'],
  ['article_views', 'SELECT * FROM article_views ORDER BY date, article_id'],
  ['article_likes', 'SELECT * FROM article_likes ORDER BY created_at, article_id, user_id'],
  ['revisions', 'SELECT * FROM revisions ORDER BY created_at, id'],
  ['pages', 'SELECT * FROM pages ORDER BY slug'],
  ['comments', 'SELECT * FROM comments ORDER BY created_at, id'],
  ['audit_logs', 'SELECT * FROM audit_logs ORDER BY created_at, id'],
];

const inserts = [];
for (const [table, query] of tables) {
  const { rows } = await client.query(query);
  let cols = (await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
    [table]
  )).rows.map((r) => r.column_name);
  cols = cols.filter((c) => c !== 'search_vector');
  if (rows.length === 0) continue;

  inserts.push(`-- ${table} (${rows.length})`);
  for (const row of rows) {
    const values = cols.map((c) => {
      if (table === 'users' && c === 'password_hash') return lit(hash);
      return lit(row[c]);
    });
    inserts.push(
      `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${values.join(', ')});`
    );
  }
  inserts.push('');
}

await client.end();

const sql = `-- =====================================================================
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
--   Kata sandi   : ${PASSWORD}
--   Segera ganti setelah login pertama.
-- =====================================================================

BEGIN;

-- Bersihkan objek lama (semua data lama ikut terhapus).
DROP TABLE IF EXISTS "audit_logs", "comments", "article_likes", "revisions", "article_views", "placements", "article_tags",
  "articles", "media", "tags", "categories", "pages", "sessions", "users", "live_readers", "article_read_stats" CASCADE;
DROP TYPE IF EXISTS "Role", "ArticleStatus", "PlacementType";

${ddl}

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
${inserts.join('\n')}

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

-- Artikel yang sedang dibaca sekarang (pembaca online per artikel).
CREATE OR REPLACE FUNCTION gugah_live_articles(p_limit integer DEFAULT 8)
RETURNS TABLE (article_id text, slug text, title text, online bigint)
LANGUAGE sql STABLE AS $$
  SELECT a.id AS article_id, a.slug, a.title, count(*)::bigint AS online
    FROM live_readers lr
    JOIN articles a ON a.id = lr.article_id
   WHERE lr.last_seen >= now() - interval '90 seconds'
     AND a.status IN ('published', 'scheduled')
     AND a.published_at <= now()
   GROUP BY a.id, a.slug, a.title
   ORDER BY count(*) DESC, a.title ASC
   LIMIT GREATEST(1, LEAST(coalesce(p_limit, 8), 20));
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
`;

writeFileSync('supabase-setup.sql', sql, 'utf8');
console.log('Selesai: supabase-setup.sql', `(${sql.length} karakter)`);
