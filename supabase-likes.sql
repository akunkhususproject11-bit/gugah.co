-- Tambahan tabel suka artikel (tombol "Suka") untuk database yang sudah berjalan.
-- Tempel di Supabase Dashboard > SQL Editor > Run (sekali saja, tidak menghapus data lain).

CREATE TABLE IF NOT EXISTS "article_likes" (
    "article_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_likes_pkey" PRIMARY KEY ("article_id", "user_id")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'article_likes_article_id_fkey') THEN
    ALTER TABLE "article_likes" ADD CONSTRAINT "article_likes_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'article_likes_user_id_fkey') THEN
    ALTER TABLE "article_likes" ADD CONSTRAINT "article_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "article_likes" TO anon, authenticated;
    ALTER TABLE public."article_likes" DISABLE ROW LEVEL SECURITY;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
