import { NextResponse } from 'next/server';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { countRows, getOne, getRows, insertRows, type Cond } from '@/lib/supabase';
import type { Article, Media } from '@/lib/types';
import { putObject, storageConfigured } from '@/lib/storage';
import { clientIp, guard, logAudit } from '@/lib/audit';
import { isEditor, KONTRIBUTOR_MAX_MEDIA } from '@/lib/rbac';
import { hasForbiddenContent, looksLikeSqlInjection, cleanText } from '@/lib/security';

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'media', 'uploads');
const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** GET /api/admin/media — daftar media library. */
export async function GET(req: Request) {
  const g = await guard(req);
  if (g.res) return g.res;
  const user = g.user;
  const conds: Cond[] = isEditor(user.role) ? [] : [['uploaded_by', `eq.${user.id}`]];
  const media = await getRows('media', {
    select:
      '*,uploader:users!media_uploaded_by_fkey(name),article:articles!media_article_id_fkey(id,title,status)',
    conds,
    order: 'created_at.desc',
    limit: 200,
  });
  return NextResponse.json({ items: media });
}

/**
 * POST /api/admin/media (multipart: file, alt, credit, articleId)
 * Kontributor: hanya untuk drafnya sendiri, maksimal 5 foto per artikel.
 */
export async function POST(req: Request) {
  const g = await guard(req);
  if (g.res) return g.res;
  const user = g.user;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Format unggahan tidak valid.' }, { status: 400 });
  }
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Pilih file gambar.' }, { status: 400 });
  if (!ALLOWED.has(file.type)) return NextResponse.json({ error: 'Format harus JPG, PNG, atau WebP.' }, { status: 400 });
  if (file.size <= 0 || file.size > MAX_BYTES) return NextResponse.json({ error: 'Ukuran gambar maksimal 8 MB.' }, { status: 400 });

  const alt = cleanText(form.get('alt'), 200);
  const credit = cleanText(form.get('credit'), 200);
  const articleIdRaw = String(form.get('articleId') ?? '').trim();
  if (hasForbiddenContent(alt) || hasForbiddenContent(credit)) {
    return NextResponse.json({ error: 'Alt/kredit mengandung tautan yang tidak diizinkan.' }, { status: 400 });
  }

  let articleId: string | null = articleIdRaw || null;
  if (user.role === 'kontributor') {
    if (!articleId) return NextResponse.json({ error: 'Pilih draf artikel Anda untuk foto ini.' }, { status: 400 });
    const artikel = await getOne<Pick<Article, 'id' | 'authorId' | 'status'>>('articles', {
      select: 'id,author_id,status',
      conds: [['id', `eq.${articleId}`]],
    });
    if (!artikel || artikel.authorId !== user.id) {
      return NextResponse.json({ error: 'Foto hanya boleh diunggah untuk draf milik Anda.' }, { status: 403 });
    }
    if (artikel.status !== 'draft' && artikel.status !== 'review') {
      return NextResponse.json({ error: 'Foto hanya boleh diunggah untuk draf yang belum terbit.' }, { status: 403 });
    }
    const jumlah = await countRows('media', [['article_id', `eq.${artikel.id}`]]);
    if (jumlah >= KONTRIBUTOR_MAX_MEDIA) {
      return NextResponse.json({ error: `Maksimal ${KONTRIBUTOR_MAX_MEDIA} foto per artikel untuk kontributor.` }, { status: 403 });
    }
  } else if (articleId) {
    const artikel = await getOne<{ id: string }>('articles', { select: 'id', conds: [['id', `eq.${articleId}`]] });
    if (!artikel) articleId = null;
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const name = randomBytes(12).toString('hex');
  const key = `uploads/${name}.jpg`;
  try {
    const pipeline = sharp(buf, { limitInputPixels: 50_000_000 }).rotate();
    const main = await pipeline
      .clone()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
    const crop16x9 = await pipeline
      .clone()
      .resize(1200, 675, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    const crop9x16 = await pipeline
      .clone()
      .resize(720, 1280, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    const info = await sharp(main).metadata();

    const files: [string, Buffer][] = [
      [key, main],
      [`uploads/${name}-16x9.jpg`, crop16x9],
      [`uploads/${name}-9x16.jpg`, crop9x16],
    ];
    if (storageConfigured()) {
      for (const [k, data] of files) await putObject(k, data, 'image/jpeg');
    } else {
      for (const [k, data] of files) await writeFile(path.join(UPLOAD_DIR, path.basename(k)), data);
    }

    const [media] = await insertRows<Media>('media', [
      {
        key,
        mime: 'image/jpeg',
        width: info.width ?? 0,
        height: info.height ?? 0,
        alt,
        credit,
        uploadedBy: user.id,
        articleId,
      },
    ]);
    await logAudit({ userId: user.id, action: 'media_upload', entity: 'media', entityId: media.id, ip: clientIp(req) });
    return NextResponse.json(
      {
        ok: true,
        media,
        variants: { original: `/media/${key}`, w16x9: `/media/uploads/${name}-16x9.jpg`, w9x16: `/media/uploads/${name}-9x16.jpg` },
      },
      { status: 201 }
    );
  } catch (e) {
    console.error('Gagal memproses gambar:', e);
    return NextResponse.json({ error: 'Gambar tidak dapat diproses. Coba file lain.' }, { status: 400 });
  }
}
