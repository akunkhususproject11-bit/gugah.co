import { NextResponse } from 'next/server';
import { rpc } from '@/lib/supabase';

type Body = { slug?: unknown; seconds?: unknown; first?: unknown; view?: unknown };

/**
 * POST /api/views
 *   { slug }                         — tambah jumlah baca harian artikel
 *   { slug, seconds, first, view:false } — tambah waktu baca (detik) untuk analisis
 */
export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
  }
  const slug = typeof body.slug === 'string' ? body.slug.trim().slice(0, 200) : '';
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });

  const isView = body.view !== false;
  const rawSeconds = typeof body.seconds === 'number' && Number.isFinite(body.seconds) ? Math.floor(body.seconds) : 0;
  const seconds = Math.max(0, Math.min(rawSeconds, 7200));

  if (isView) {
    const ok = await rpc<boolean>('gugah_record_view', { p_slug: slug });
    if (!ok) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });
  }

  if (seconds >= 1) {
    try {
      await rpc('gugah_record_read', { p_slug: slug, p_seconds: seconds, p_new_session: body.first === true });
    } catch {
      // Tabel/RPC analisis belum dibuat: jumlah baca tetap tersimpan.
    }
  }

  return NextResponse.json({ ok: true });
}
