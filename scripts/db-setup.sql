-- Dijalankan setelah `prisma db push` (lihat npm run db:setup).
-- Mengisi kolom search_vector (full-text PostgreSQL, bahasa Indonesia) dan indeks GIN.

CREATE OR REPLACE FUNCTION gugah_articles_search_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('indonesian', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('indonesian', coalesce(NEW.excerpt, '')), 'B') ||
    setweight(to_tsvector('indonesian', regexp_replace(coalesce(NEW.body, ''), '<[^>]+>', ' ', 'g')), 'C');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS articles_search_trigger ON articles;
CREATE TRIGGER articles_search_trigger
  BEFORE INSERT OR UPDATE OF title, excerpt, body ON articles
  FOR EACH ROW EXECUTE FUNCTION gugah_articles_search_update();

CREATE INDEX IF NOT EXISTS articles_search_idx ON articles USING GIN (search_vector);

-- Perbarui artikel yang sudah ada.
UPDATE articles SET title = title;
