// Penyimpanan media di Supabase Storage (bucket publik).
// Memakai VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY yang sama dengan database.
// Tanpa itu, media disimpan di disk lokal (storage/media).

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
export const MEDIA_BUCKET = process.env.SUPABASE_MEDIA_BUCKET || 'media';

export function storageConfigured(): boolean {
  return Boolean(SUPABASE_URL && ANON_KEY);
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = { apikey: ANON_KEY };
  // Kunci JWT (anon lama) butuh header Authorization; kunci baru cukup lewat header apikey.
  if (ANON_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${ANON_KEY}`;
  return headers;
}

function encodePath(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

function objectUrl(key: string): string {
  return `${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}/${encodePath(key)}`;
}

/** Unggah atau timpa satu file di bucket media. */
export async function putObject(key: string, data: Buffer, contentType: string): Promise<void> {
  const res = await fetch(objectUrl(key), {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': contentType, 'x-upsert': 'true' },
    body: new Uint8Array(data),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Supabase Storage gagal mengunggah ${key} (${res.status}): ${await res.text()}`);
  }
}

/** Ambil file publik dari bucket media. Kembalikan null bila tidak ada. */
export async function getObject(key: string): Promise<Response | null> {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${encodePath(key)}`, {
    cache: 'no-store',
  });
  return res.ok ? res : null;
}

/** Hapus satu file di bucket media (abaikan bila tidak ada). */
export async function removeObject(key: string): Promise<void> {
  try {
    await fetch(objectUrl(key), { method: 'DELETE', headers: authHeaders(), cache: 'no-store' });
  } catch {
    // abaikan kegagalan jaringan; baris database sudah dihapus
  }
}
