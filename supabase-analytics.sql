-- =====================================================================
-- GUGAH.CO - Analisis pembaca (upgrade dari live_readers lama)
-- Jalankan sekali di Supabase Dashboard > SQL Editor > New query.
-- Aman dijalankan pada database yang sudah berisi data (tidak menghapus data lain).
-- Skrip ini melengkapi:
--   1. live_readers.device          -> perangkat pembaca (Ponsel/Tablet/Desktop)
--   2. article_read_stats           -> waktu baca per artikel per hari
--   3. gugah_record_read()          -> catat waktu baca
--   4. gugah_reader_devices()       -> ringkasan perangkat 24 jam terakhir
--   5. gugah_live_heartbeat()       -> versi baru dengan parameter perangkat
-- Tidak menyimpan IP atau data pribadi; hanya ID acak browser + waktu aktif.
-- =====================================================================

BEGIN;

-- Pembaca realtime (dibuat bila belum ada).
CREATE TABLE IF NOT EXISTS "live_readers" (
    "visitor_id" TEXT NOT NULL,
    "article_id" TEXT,
    "page" TEXT NOT NULL DEFAULT '/',
    "device" TEXT NOT NULL DEFAULT 'Desktop',
    "last_seen" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "live_readers_pkey" PRIMARY KEY ("visitor_id")
);
ALTER TABLE "live_readers" ADD COLUMN IF NOT EXISTS "device" TEXT NOT NULL DEFAULT 'Desktop';
CREATE INDEX IF NOT EXISTS "live_readers_last_seen_idx" ON "live_readers"("last_seen");
CREATE INDEX IF NOT EXISTS "live_readers_article_idx" ON "live_readers"("article_id", "last_seen");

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

-- Satu detak pembaca: simpan/segarkan status online lalu kembalikan jumlah pembaca.
-- Pembaca dihitung online bila aktif dalam 90 detik terakhir.
DROP FUNCTION IF EXISTS gugah_live_heartbeat(text, text, text);
CREATE OR REPLACE FUNCTION gugah_live_heartbeat(
  p_visitor text,
  p_slug text DEFAULT NULL,
  p_page text DEFAULT '/',
  p_device text DEFAULT 'Desktop'
)
RETURNS TABLE (online bigint, article_online bigint)
LANGUAGE plpgsql
AS $$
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
  VALUES (
    left(coalesce(p_visitor, ''), 64),
    v_article_id,
    left(coalesce(p_page, '/'), 200),
    left(coalesce(nullif(p_device, ''), 'Desktop'), 20),
    now()
  )
  ON CONFLICT (visitor_id) DO UPDATE
    SET article_id = EXCLUDED.article_id,
        page = EXCLUDED.page,
        device = EXCLUDED.device,
        last_seen = now();

  -- Bersihkan penonton yang sudah lama tidak aktif (sesekali saja agar hemat).
  IF random() < 0.02 THEN
    DELETE FROM live_readers WHERE last_seen < v_stale;
  END IF;

  RETURN QUERY
    SELECT
      (SELECT count(*) FROM live_readers lr WHERE lr.last_seen >= v_cutoff)::bigint,
      (SELECT count(*) FROM live_readers lr
        WHERE lr.last_seen >= v_cutoff AND lr.article_id = v_article_id)::bigint;
END $$;

-- Baca jumlah pembaca tanpa menambah detak.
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

-- Izinkan anon key (VITE_SUPABASE_ANON_KEY) memakai tabel dan fungsi di atas.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "live_readers" TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "article_read_stats" TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION gugah_live_heartbeat(text, text, text, text) TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION gugah_live_count(text) TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION gugah_record_read(text, integer, boolean) TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION gugah_reader_devices() TO anon, authenticated;
    GRANT EXECUTE ON FUNCTION gugah_live_articles(integer) TO anon, authenticated;
    ALTER TABLE "live_readers" DISABLE ROW LEVEL SECURITY;
    ALTER TABLE "article_read_stats" DISABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Muat ulang skema PostgREST agar tabel/fungsi baru langsung terbaca.
NOTIFY pgrst, 'reload schema';

COMMIT;
