// Siapkan Supabase Storage dan unggah gambar bawaan storage/media ke bucket.
// Jalankan setelah .env berisi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
// Pemakaian: npm run storage:setup
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

if (process.loadEnvFile) process.loadEnvFile('.env');

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || 'media';

if (!SUPABASE_URL || !ANON_KEY) {
  console.error('Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env terlebih dahulu.');
  process.exit(1);
}

function authHeaders() {
  const headers = { apikey: ANON_KEY };
  if (ANON_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${ANON_KEY}`;
  return headers;
}

async function ensureBucket() {
  const check = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, { headers: authHeaders() });
  if (check.ok) {
    console.log(`Bucket "${BUCKET}" sudah ada.`);
    return;
  }
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  });
  if (!res.ok && res.status !== 409) {
    console.error('Gagal membuat bucket:', res.status, await res.text());
    process.exit(1);
  }
  console.log(`Bucket "${BUCKET}" dibuat (publik).`);
}

async function upload(key, file) {
  const data = readFileSync(file);
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${key}`, {
    method: 'POST',
    headers: {
      ...authHeaders(),
      'Content-Type': key.endsWith('.png') ? 'image/png' : 'image/jpeg',
      'x-upsert': 'true',
    },
    body: data,
  });
  if (!res.ok) {
    console.error(`Gagal mengunggah ${key}:`, res.status, await res.text());
    process.exit(1);
  }
}

await ensureBucket();

const dir = path.join(process.cwd(), 'storage', 'media');
const files = readdirSync(dir).filter((f) => statSync(path.join(dir, f)).isFile());
for (const f of files) {
  await upload(f, path.join(dir, f));
}
console.log(`Selesai. ${files.length} gambar diunggah ke bucket "${BUCKET}".`);
