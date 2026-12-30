import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';

const ROOT = path.join(process.cwd(), 'storage', 'media');

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

/** Menyajikan file media dari storage/media (termasuk hasil unggahan CMS). */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const rel = (parts ?? []).join('/');
  if (!rel || !/^[a-zA-Z0-9._/-]+$/.test(rel) || rel.includes('..') || rel.startsWith('/')) {
    return new NextResponse('Tidak ditemukan', { status: 404 });
  }
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep)) {
    return new NextResponse('Tidak ditemukan', { status: 404 });
  }
  try {
    const data = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': MIME[ext] ?? 'application/octet-stream',
        'Content-Length': String(data.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Tidak ditemukan', { status: 404 });
  }
}
