-- Tambahan kolom perangkat & lokasi untuk audit_logs.
-- Jalankan sekali di Supabase Dashboard > SQL Editor > New query > Run.
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "device" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "location" TEXT;
