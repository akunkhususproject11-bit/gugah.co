-- Tambahan tabel komentar untuk database yang sudah berjalan.
-- Tempel di Supabase Dashboard > SQL Editor > Run (sekali saja, tidak menghapus data lain).

CREATE TABLE IF NOT EXISTS "comments" (
    "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
    "article_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "comments_article_id_idx" ON "comments"("article_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'comments_article_id_fkey') THEN
    ALTER TABLE "comments" ADD CONSTRAINT "comments_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'comments_user_id_fkey') THEN
    ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "comments" TO anon, authenticated;
    ALTER TABLE public."comments" DISABLE ROW LEVEL SECURITY;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
