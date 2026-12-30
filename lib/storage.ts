// Penyimpanan media di Supabase Storage (bucket publik).
// Dipakai saat env SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY diisi.
// Tanpa itu, media disimpan di disk lokal (storage/media) seperti sebelumnya.

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
export const MEDIA_BUCKET = process.env.SUPABASE_MEDIA_BUCKET || 'media';

export function storageConfigured(): boolean {
  return Boolean(SUPABASE_URL && SERVICE_KEY);
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = { apikey: SERVICE_KEY };
  // Kunci lama (service_role) berupa JWT dan butuh header Authorization.
  // Kunci baru (sb_secret_...) cukup lewat header apikey.
  if (SERVICE_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${SERVICE_KEY}`;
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
