import { NextResponse } from 'next/server';
import { rpc } from '@/lib/supabase';

// API pembaca realtime. POST = kirim detak (heartbeat) + ambil jumlah online.
// GET  = baca jumlah online tanpa menambah detak (untuk debug/monitoring).

const VISITOR_RE = /^[A-Za-z0-9_-]{8,64}$/;
const SLUG_RE = /^[a-z0-9-]{1,200}$/;
const PAGE_MAX = 200;
const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };

type Row = { online: number | string | null; article_online: number | string | null };

/** Kelompokkan User-Agent menjadi jenis perangkat untuk analisis. */
function deviceFromUa(ua: string): 'Ponsel' | 'Tablet' | 'Desktop' {
  if (/iPad|Tablet/i.test(ua)) return 'Tablet';
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'Ponsel';
  return 'Desktop';
}

function toCounts(row: Row | undefined) {
  return {
    online: Number(row?.online ?? 0) || 0,
    articleOnline: Number(row?.article_online ?? 0) || 0,
  };
}

async function counts(fn: string, args: Record<string, unknown>) {
  const rows = await rpc<Row[] | Row>(fn, args);
  return toCounts(Array.isArray(rows) ? rows[0] : (rows as Row | undefined));
}

export async function POST(req: Request) {
  let body: { visitorId?: unknown; slug?: unknown; page?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400, headers: NO_STORE });
  }

  const visitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
  if (!VISITOR_RE.test(visitorId)) {
    return NextResponse.json({ error: 'visitorId tidak valid.' }, { status: 400, headers: NO_STORE });
  }
  const rawSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const slug = rawSlug && SLUG_RE.test(rawSlug) ? rawSlug : null;
  const page = typeof body.page === 'string' ? body.page.slice(0, PAGE_MAX) : '/';

  const device = deviceFromUa(req.headers.get('user-agent') ?? '');
  try {
    let data;
    try {
      data = await counts('gugah_live_heartbeat', {
        p_visitor: visitorId,
        p_slug: slug,
        p_page: page,
        p_device: device,
      });
    } catch {
      // Database belum memakai versi heartbeat dengan kolom perangkat.
      data = await counts('gugah_live_heartbeat', {
        p_visitor: visitorId,
        p_slug: slug,
        p_page: page,
      });
    }
    return NextResponse.json(data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: 'Gagal menghitung pembaca.' }, { status: 503, headers: NO_STORE });
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawSlug = (url.searchParams.get('slug') ?? '').trim();
  const slug = rawSlug && SLUG_RE.test(rawSlug) ? rawSlug : null;

  try {
    const data = await counts('gugah_live_count', { p_slug: slug });
    return NextResponse.json(data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: 'Gagal menghitung pembaca.' }, { status: 503, headers: NO_STORE });
  }
}
