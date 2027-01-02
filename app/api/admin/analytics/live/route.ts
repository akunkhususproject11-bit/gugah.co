import { NextResponse } from 'next/server';
import { guard } from '@/lib/audit';
import { getLiveSnapshot } from '@/lib/analytics';

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };

/** GET /api/admin/analytics/live — angka pembaca aktif & baca hari ini (khusus Master Admin). */
export async function GET(req: Request) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  try {
    const data = await getLiveSnapshot();
    return NextResponse.json(data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: 'Gagal memuat data pembaca.' }, { status: 503, headers: NO_STORE });
  }
}
