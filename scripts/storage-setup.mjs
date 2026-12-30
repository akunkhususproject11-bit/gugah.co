// Siapkan Supabase Storage dan unggah gambar bawaan storage/media ke bucket.
// Jalankan setelah .env berisi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (atau pakai kunci secret baru).
// Pemakaian: npm run storage:setup
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

if (process.loadEnvFile) process.loadEnvFile('.env');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = process.env.SUPABASE_MEDIA_BUCKET || 'media';

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env terlebih dahulu.');
  process.exit(1);
}

function authHeaders() {
  const headers = { apikey: SERVICE_KEY };
  if (SERVICE_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${SERVICE_KEY}`;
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
