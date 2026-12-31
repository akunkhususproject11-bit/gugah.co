import { NextResponse } from 'next/server';
import type { Article, ArticleStatus } from '@/lib/types';
import { deleteRows, getOne, getRows, updateRows } from '@/lib/supabase';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { canEditArticle, canViewArticle, isEditor, isMasterAdmin } from '@/lib/rbac';
import { sanitizeHtml, plainText } from '@/lib/sanitize';
import { hasForbiddenContent, looksLikeSqlInjection, isSafeId } from '@/lib/security';
import { checkContentSafety, contentSafetyMessage } from '@/lib/contentSafety';
import { uniqueSlug } from '@/lib/slug';
import { saveRevision, statusSnapshot, syncTags } from '@/lib/articles';

type Ctx = { params: Promise<{ id: string }> };
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

function parseDateInput(v: unknown): Date | null {
  if (typeof v !== 'string' || !v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

const DETAIL_SELECT =
  'id,slug,title,excerpt,body,status,category_id,author_id,editor_id,cover_media_id,published_at,created_at,updated_at,category:categories!articles_category_id_fkey(id,name),cover:media!articles_cover_media_id_fkey(*),author:users!articles_author_id_fkey(id,name),editor:users!articles_editor_id_fkey(id,name),tags:article_tags(tag:tags!article_tags_tag_id_fkey(id,name,proposed))';

/** GET /api/admin/articles/[id] */
export async function GET(req: Request, { params }: Ctx) {
  const g = await guard(req);
  if (g.res) return g.res;
  const { id } = await params;
  if (!isSafeId(id)) return err('ID tidak valid.', 400);
  const article = await getOne<Article>( 'articles', {
    select: DETAIL_SELECT,
    conds: [['id', `eq.${id}`]],
  });
  if (!article) return err('Artikel tidak ditemukan.', 404);
  if (!canViewArticle(g.user, article)) return err('Akses ditolak.', 403);
  return NextResponse.json({ article });
}

/**
 * PATCH /api/admin/articles/[id]
 * Isi: title, excerpt, body, categoryId, coverMediaId, tags[], note, autosave, publishedAt, revisionId, action.
 * action: '' (simpan) | submit | return | publish | schedule | archive | correct | restore
 */
export async function PATCH(req: Request, { params }: Ctx) {
  const g = await guard(req);
  if (g.res) return g.res;
  const user = g.user;
  const ip = clientIp(req);
  const { id } = await params;
  if (!isSafeId(id)) return err('ID tidak valid.', 400);

  const article = await getOne<Article>('articles', { conds: [['id', `eq.${id}`]] });
  if (!article) return err('Artikel tidak ditemukan.', 404);

  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return err('Data tidak valid.');

  const action = typeof body.action === 'string' ? body.action : '';
  const autosave = body.autosave === true && action === '';
  const editorOnly = ['return', 'publish', 'schedule', 'archive', 'correct', 'restore'];
  if (editorOnly.includes(action) && !isEditor(user.role)) {
    return err('Hanya Master Admin dan Editor yang boleh melakukan aksi ini.', 403);
  }
  if (!editorOnly.includes(action) && action !== '' && action !== 'submit' && action !== 'save') {
    return err('Aksi tidak dikenal.');
  }

  const hasContentField = ['title', 'excerpt', 'body', 'categoryId', 'coverMediaId', 'tags'].some((k) => k in body);
  const bolehKonten = canEditArticle(user, article) || (isEditor(user.role) && action !== '');
  if (hasContentField && !bolehKonten) {
    return err('Artikel yang sudah terbit hanya dapat dikoreksi oleh Master Admin atau Editor.', 403);
  }

  const updates: Record<string, unknown> = {};
  let contentChanged = false;
  let finalCategoryId: string | null = article.categoryId;
  let tagsToSync: string[] | null = null;
  let finalTitle = article.title;
  let finalBody = article.body;

  if (hasContentField && bolehKonten) {
    if (typeof body.title === 'string') {
      const t = body.title.trim().slice(0, 200);
      if (t.length < 3) return err('Judul minimal 3 karakter.');
      if (hasForbiddenContent(t)) return err('Judul mengandung tautan yang tidak diizinkan.');
      if (looksLikeSqlInjection(t)) return err('Input tidak valid.');
      const titleSafety = checkContentSafety(t);
      if (!titleSafety.safe) return err(contentSafetyMessage(titleSafety.flagged));
      if (t !== article.title) {
        updates.title = t;
        finalTitle = t;
        contentChanged = true;
        if (article.status === 'draft' || article.status === 'review') {
          updates.slug = await uniqueSlug(t, async (s) => {
            const found = await getOne<{ id: string }>('articles', { select: 'id', conds: [['slug', `eq.${s}`]] });
            return Boolean(found && found.id !== article.id);
          });
        }
      }
    }
    if (typeof body.excerpt === 'string') {
      const ex = body.excerpt.trim().slice(0, 400);
      if (hasForbiddenContent(ex)) return err('Ringkasan mengandung tautan yang tidak diizinkan.');
      const excerptSafety = checkContentSafety(ex);
      if (!excerptSafety.safe) return err(contentSafetyMessage(excerptSafety.flagged));
      if (ex !== article.excerpt) {
        updates.excerpt = ex;
        contentChanged = true;
      }
    }
    if (typeof body.body === 'string') {
      if (hasForbiddenContent(body.body)) return err('Isi artikel mengandung tautan yang tidak diizinkan.');
      const bodySafety = checkContentSafety(plainText(body.body));
      if (!bodySafety.safe) return err(contentSafetyMessage(bodySafety.flagged));
      const isi = sanitizeHtml(body.body);
      if (isi !== article.body) {
        updates.body = isi;
        finalBody = isi;
        contentChanged = true;
      }
    }
    if ('categoryId' in body) {
      const cid = typeof body.categoryId === 'string' && body.categoryId ? body.categoryId : null;
      if (cid) {
        const cat = await getOne<{ id: string }>('categories', { select: 'id', conds: [['id', `eq.${cid}`]] });
        if (!cat) return err('Kategori tidak ditemukan.');
      }
      if (cid !== article.categoryId) {
        updates.categoryId = cid;
        finalCategoryId = cid;
        contentChanged = true;
      }
    }
    if ('coverMediaId' in body) {
      const mid = typeof body.coverMediaId === 'string' && body.coverMediaId ? body.coverMediaId : null;
      if (mid) {
        const m = await getOne<{ id: string }>('media', { select: 'id', conds: [['id', `eq.${mid}`]] });
        if (!m) return err('Media sampul tidak ditemukan.');
      }
      if (mid !== article.coverMediaId) {
        updates.coverMediaId = mid;
        contentChanged = true;
      }
    }
    if (Array.isArray(body.tags)) {
      for (const t of body.tags) {
        if (typeof t === 'string' && hasForbiddenContent(t)) return err('Tag mengandung tautan yang tidak diizinkan.');
      }
      tagsToSync = body.tags.filter((t): t is string => typeof t === 'string');
      contentChanged = true;
    }
  }

  const now = new Date();
  let newStatus: ArticleStatus = article.status;
  let publishDate: Date | undefined;
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : '';
  let revisionNote = note;

  switch (action) {
    case 'submit': {
      if (article.status !== 'draft') return err('Hanya draf yang dapat diajukan untuk review.');
      newStatus = 'review';
      revisionNote = note || 'Diajukan untuk review';
      break;
    }
    case 'return': {
      if (article.status !== 'review') return err('Hanya artikel berstatus review yang dapat dikembalikan.');
      newStatus = 'draft';
      revisionNote = note || 'Dikembalikan ke draf';
      break;
    }
    case 'publish': {
      if (!['review', 'scheduled', 'archived'].includes(article.status)) {
        return err('Alur terbit: draf → review → terbit. Ajukan review terlebih dahulu.');
      }
      if (finalTitle.trim().length < 3) return err('Judul wajib diisi sebelum terbit.');
      if (plainText(finalBody).length < 20) return err('Isi berita terlalu pendek untuk diterbitkan.');
      if (!finalCategoryId) return err('Pilih kategori sebelum menerbitkan.');
      if (!updates.excerpt && !article.excerpt.trim()) {
        updates.excerpt = plainText(finalBody).slice(0, 200);
      }
      // Tanggal, jam, dan tahun terbit diisi otomatis oleh sistem saat diterbitkan.
      newStatus = 'published';
      publishDate = now;
      updates.editorId = user.id;
      revisionNote = note || 'Diterbitkan';
      break;
    }
    case 'schedule': {
      if (!['review', 'scheduled'].includes(article.status)) {
        return err('Artikel harus berstatus review untuk dijadwalkan.');
      }
      if (finalTitle.trim().length < 3) return err('Judul wajib diisi sebelum dijadwalkan.');
      if (plainText(finalBody).length < 20) return err('Isi berita terlalu pendek.');
      if (!finalCategoryId) return err('Pilih kategori sebelum menjadwalkan.');
      const pd = parseDateInput(body.publishedAt);
      if (!pd) return err('Waktu terbit terjadwal tidak valid.');
      if (pd.getTime() <= now.getTime()) return err('Waktu terbit terjadwal harus di masa depan.');
      newStatus = 'scheduled';
      publishDate = pd;
      updates.editorId = user.id;
      revisionNote = note || 'Dijadwalkan terbit';
      break;
    }
    case 'archive': {
      if (!['published', 'scheduled'].includes(article.status)) {
        return err('Hanya artikel terbit atau terjadwal yang dapat diarsipkan.');
      }
      newStatus = 'archived';
      revisionNote = note || 'Diarsipkan';
      break;
    }
    case 'correct': {
      if (!['published', 'scheduled', 'archived'].includes(article.status)) {
        return err('Koreksi hanya untuk artikel yang sudah terbit.');
      }
      revisionNote = note || 'Koreksi';
      if (!contentChanged) return err('Tidak ada perubahan untuk dikoreksi.');
      break;
    }
    case 'restore': {
      const revId = typeof body.revisionId === 'string' ? body.revisionId : '';
      const rev = revId
        ? await getOne<{ snapshot: { title?: unknown; excerpt?: unknown; body?: unknown } }>('revisions', {
            conds: [
              ['id', `eq.${revId}`],
              ['article_id', `eq.${article.id}`],
            ],
          })
        : null;
      if (!rev) return err('Revisi tidak ditemukan.', 404);
      const snap = rev.snapshot;
      if (typeof snap.title === 'string' && snap.title.trim().length >= 3) {
        updates.title = snap.title.trim().slice(0, 200);
        finalTitle = updates.title as string;
      }
      if (typeof snap.excerpt === 'string') updates.excerpt = snap.excerpt.slice(0, 400);
      if (typeof snap.body === 'string') updates.body = sanitizeHtml(snap.body);
      contentChanged = true;
      revisionNote = note || 'Pulihkan revisi';
      break;
    }
    case '':
    case 'save':
      revisionNote = note || 'Simpan perubahan';
      break;
    default:
      return err('Aksi tidak dikenal.');
  }

  if (!contentChanged && newStatus === article.status && action === '') {
    return NextResponse.json({ ok: true, unchanged: true, article: { id: article.id, slug: article.slug, status: article.status } });
  }

  const data: Record<string, unknown> = { ...updates };
  if (newStatus !== article.status) data.status = newStatus;
  if (publishDate) data.publishedAt = publishDate;
  const [updated] = await updateRows<Article>('articles', [['id', `eq.${article.id}`]], data);
  if (tagsToSync) await syncTags(updated.id, tagsToSync, user.role);
  if (!autosave && (contentChanged || newStatus !== article.status || action === 'restore' || action === 'correct')) {
    await saveRevision(updated.id, user.id, statusSnapshot(updated), revisionNote);
  }

  if (!autosave) {
    await logAudit({
      userId: user.id,
      action: `article_${action || 'update'}`,
      entity: 'article',
      entityId: article.id,
      ip,
    });
  }

  return NextResponse.json({
    ok: true,
    article: {
      id: updated.id,
      slug: updated.slug,
      title: updated.title,
      status: updated.status,
      publishedAt: updated.publishedAt,
      updatedAt: updated.updatedAt,
    },
  });
}

/** DELETE /api/admin/articles/[id] — hapus permanen (hanya Master Admin). */
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const { id } = await params;
  if (!isSafeId(id)) return err('ID tidak valid.', 400);
  if (!isMasterAdmin(g.user.role)) return err('Hanya Master Admin yang boleh menghapus permanen.', 403);
  const article = await getOne<{ id: string; title: string }>('articles', { select: 'id,title', conds: [['id', `eq.${id}`]] });
  if (!article) return err('Artikel tidak ditemukan.', 404);
  await deleteRows('articles', [['id', `eq.${id}`]]);
  await logAudit({ userId: g.user.id, action: 'article_delete', entity: 'article', entityId: id, ip: clientIp(req) });
  return NextResponse.json({ ok: true });
}
