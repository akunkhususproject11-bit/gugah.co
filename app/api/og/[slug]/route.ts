import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { getArticleBySlug } from '@/lib/queries';
import { getObject, storageConfigured } from '@/lib/storage';

// Gambar pratinjau berbagi (Open Graph) ukuran 1200x630 untuk kartu share WhatsApp/Facebook/X.
const W = 1200;
const H = 630;
const ROOT = path.join(process.cwd(), 'storage', 'media');

async function loadCover(key: string): Promise<Buffer | null> {
  if (!/^[a-zA-Z0-9._/-]+$/.test(key) || key.includes('..') || key.startsWith('/')) return null;
  if (storageConfigured()) {
    try {
      const remote = await getObject(key);
      if (remote) return Buffer.from(await remote.arrayBuffer());
    } catch {
      // lanjut ke penyimpanan lokal
    }
  }
  try {
    return await readFile(path.join(ROOT, key));
  } catch {
    return null;
  }
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function wrapLines(text: string, max: number, limit = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === limit) break;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur && lines.length < limit) lines.push(cur);
  if (words.length && lines.length === limit) {
    const used = lines.join(' ').split(/\s+/).length;
    if (used < words.length) lines[limit - 1] = lines[limit - 1].slice(0, max - 1).trimEnd() + '…';
  }
  return lines;
}

async function fallback(title: string, category: string): Promise<Buffer> {
  const lines = wrapLines(title, 34, 3);
  const tspans = lines
    .map((l, i) => `<text x="72" y="${300 + i * 68}" font-family="Arial,Helvetica,sans-serif" font-size="56" font-weight="700" fill="#ffffff">${esc(l)}</text>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#07351f"/>
      <stop offset="0.5" stop-color="#0a4d2c"/>
      <stop offset="1" stop-color="#0e8a4a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <circle cx="1080" cy="80" r="260" fill="#ffffff" opacity="0.05"/>
  <circle cx="1140" cy="560" r="200" fill="#3fe077" opacity="0.10"/>
  <rect x="72" y="100" width="${Math.max(120, category.length * 17 + 44)}" height="44" rx="8" fill="#0e8a4a"/>
  <text x="94" y="131" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="700" fill="#ffffff">${esc(category)}</text>
  ${tspans}
  <text x="72" y="560" font-family="Arial,Helvetica,sans-serif" font-size="38" font-weight="800" fill="#3fe077">GUGAH.CO</text>
  <text x="72" y="594" font-family="Arial,Helvetica,sans-serif" font-size="20" fill="#cfe7d8">Informasi Aktual, Terpercaya, dan Inspiratif</text>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 84 }).toBuffer();
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await getArticleBySlug(slug);
  if (!a) return new NextResponse('Tidak ditemukan', { status: 404 });

  let out: Buffer | null = null;
  if (a.cover) {
    const raw = await loadCover(a.cover.key);
    if (raw) {
      try {
        out = await sharp(raw)
          .rotate()
          .resize(W, H, { fit: 'cover', position: 'centre' })
          .jpeg({ quality: 82, mozjpeg: true })
          .toBuffer();
      } catch {
        out = null;
      }
    }
  }
  if (!out) out = await fallback(a.title, a.category?.name ?? 'Berita');

  return new NextResponse(new Uint8Array(out), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(out.byteLength),
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
