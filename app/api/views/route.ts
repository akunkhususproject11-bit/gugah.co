import { NextResponse } from 'next/server';
import { rpc } from '@/lib/supabase';

/** POST /api/views { slug } — menambah jumlah baca harian artikel (untuk Terpopuler 7 hari). */
export async function POST(req: Request) {
  let body: { slug?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
  }
  const slug = typeof body.slug === 'string' ? body.slug.trim().slice(0, 200) : '';
  if (!slug) return NextResponse.json({ error: 'slug wajib diisi.' }, { status: 400 });

  const ok = await rpc<boolean>('gugah_record_view', { p_slug: slug });
  if (!ok) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
