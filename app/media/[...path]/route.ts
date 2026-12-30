import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { getObject, storageConfigured } from '@/lib/storage';

const ROOT = path.join(process.cwd(), 'storage', 'media');

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

/** Menyajikan file media dari Supabase Storage, atau dari storage/media lokal bila belum dikonfigurasi. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const rel = (parts ?? []).join('/');
  if (!rel || !/^[a-zA-Z0-9._/-]+$/.test(rel) || rel.includes('..') || rel.startsWith('/')) {
    return new NextResponse('Tidak ditemukan', { status: 404 });
  }

  if (storageConfigured()) {
    try {
      const remote = await getObject(rel);
      if (remote) {
        const data = await remote.arrayBuffer();
        const ext = path.extname(rel).toLowerCase();
        return new NextResponse(data, {
          headers: {
            'Content-Type': remote.headers.get('content-type') ?? MIME[ext] ?? 'application/octet-stream',
            'Content-Length': String(data.byteLength),
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    } catch {
      // lanjut ke penyimpanan lokal di bawah
    }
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
