'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { deleteRows, getOne, getRows, insertRows, updateRows } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth';
import { isEditor, isMasterAdmin } from '@/lib/rbac';
import { slugify } from '@/lib/slug';
import { sanitizeHtml } from '@/lib/sanitize';
import { logAudit } from '@/lib/audit';
import { hasForbiddenContent, looksLikeSqlInjection, cleanText } from '@/lib/security';

async function wajibEditor() {
  const u = await getCurrentUser();
  if (!u || !isEditor(u.role)) throw new Error('Akses ditolak.');
  return u;
}

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? '').trim();
}

function selesai(path: string, pesan: string, tipe: 'ok' | 'err' = 'ok'): never {
  revalidatePath('/');
  revalidatePath('/admin/kategori');
  revalidatePath('/admin/halaman');
  redirect(`${path}?pesan=${encodeURIComponent(pesan)}&tipe=${tipe}`);
}

export async function buatKategori(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const name = cleanText(str(fd, 'name'), 60);
  const slug = slugify(str(fd, 'slug') || name);
  if (name.length < 2) selesai('/admin/kategori', 'Nama kategori minimal 2 karakter.', 'err');
  if (hasForbiddenContent(name) || hasForbiddenContent(slug)) selesai('/admin/kategori', 'Nama/slug mengandung tautan yang tidak diizinkan.', 'err');
  if (looksLikeSqlInjection(name) || looksLikeSqlInjection(slug)) selesai('/admin/kategori', 'Input tidak valid.', 'err');
  if (!slug) selesai('/admin/kategori', 'Slug tidak valid.', 'err');
  const ada = await getOne<{ id: string }>('categories', { select: 'id', conds: [['slug', `eq.${slug}`]] });
  if (ada) selesai('/admin/kategori', 'Slug kategori sudah dipakai.', 'err');
  const parentId = str(fd, 'parentId') || null;
  if (parentId) {
    const p = await getOne<{ id: string }>('categories', { select: 'id', conds: [['id', `eq.${parentId}`]] });
    if (!p) selesai('/admin/kategori', 'Kategori induk tidak ditemukan.', 'err');
  }
  const sortOrder = Number(str(fd, 'sortOrder')) || 0;
  const [c] = await insertRows<{ id: string }>('categories', [{ name, slug, parentId, sortOrder }]);
  await logAudit({ userId: user.id, action: 'category_create', entity: 'category', entityId: c?.id ?? null });
  selesai('/admin/kategori', `Kategori "${name}" ditambahkan.`);
}

export async function ubahKategori(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const name = str(fd, 'name').slice(0, 60);
  const slug = slugify(str(fd, 'slug') || name);
  if (!id) selesai('/admin/kategori', 'Data tidak valid.', 'err');
  if (name.length < 2) selesai('/admin/kategori', 'Nama kategori minimal 2 karakter.', 'err');
  if (!slug) selesai('/admin/kategori', 'Slug tidak valid.', 'err');
  const kategori = await getOne<{ id: string }>('categories', {
    select: 'id',
    conds: [['id', `eq.${id}`]],
  });
  if (!kategori) selesai('/admin/kategori', 'Kategori tidak ditemukan.', 'err');
  const children = await getRows<{ id: string }>('categories', {
    select: 'id',
    conds: [['parent_id', `eq.${id}`]],
  });
  const bentrok = await getOne<{ id: string }>('categories', { select: 'id', conds: [['slug', `eq.${slug}`]] });
  if (bentrok && bentrok.id !== id) selesai('/admin/kategori', 'Slug kategori sudah dipakai.', 'err');
  let parentId = str(fd, 'parentId') || null;
  if (parentId === id) selesai('/admin/kategori', 'Kategori tidak boleh menjadi induk dirinya sendiri.', 'err');
  if (parentId && children.some((c) => c.id === parentId)) {
    selesai('/admin/kategori', 'Kategori tidak boleh menjadi induk dari induknya sendiri.', 'err');
  }
  if (parentId) {
    const p = await getOne<{ id: string }>('categories', { select: 'id', conds: [['id', `eq.${parentId}`]] });
    if (!p) parentId = null;
  }
  const sortOrder = Number(str(fd, 'sortOrder')) || 0;
  await updateRows('categories', [['id', `eq.${id}`]], { name, slug, parentId, sortOrder });
  await logAudit({ userId: user.id, action: 'category_update', entity: 'category', entityId: id });
  selesai('/admin/kategori', `Kategori "${name}" diperbarui.`);
}

export async function hapusKategori(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const kategori = await getOne<{ id: string; name: string }>('categories', { select: 'id,name', conds: [['id', `eq.${id}`]] });
  if (!kategori) selesai('/admin/kategori', 'Kategori tidak ditemukan.', 'err');
  await deleteRows('categories', [['id', `eq.${id}`]]);
  await logAudit({ userId: user.id, action: 'category_delete', entity: 'category', entityId: id });
  selesai('/admin/kategori', `Kategori "${kategori.name}" dihapus.`);
}

export async function setujuiTag(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const tag = await getOne<{ id: string; name: string }>('tags', { select: 'id,name', conds: [['id', `eq.${id}`]] });
  if (!tag) selesai('/admin/kategori', 'Tag tidak ditemukan.', 'err');
  await updateRows('tags', [['id', `eq.${id}`]], { proposed: false });
  await logAudit({ userId: user.id, action: 'tag_approve', entity: 'tag', entityId: id });
  selesai('/admin/kategori', `Tag "${tag.name}" disetujui dan tampil di artikel.`);
}

export async function hapusTag(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const tag = await getOne<{ id: string; name: string }>('tags', { select: 'id,name', conds: [['id', `eq.${id}`]] });
  if (!tag) selesai('/admin/kategori', 'Tag tidak ditemukan.', 'err');
  await deleteRows('tags', [['id', `eq.${id}`]]);
  await logAudit({ userId: user.id, action: 'tag_delete', entity: 'tag', entityId: id });
  selesai('/admin/kategori', `Tag "${tag.name}" dihapus.`);
}

export async function simpanHalaman(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !isMasterAdmin(user.role)) throw new Error('Akses ditolak.');
  const slug = str(fd, 'slug');
  const title = cleanText(str(fd, 'title'), 150);
  const rawBody = String(fd.get('body') ?? '');
  if (hasForbiddenContent(title) || hasForbiddenContent(rawBody)) selesai('/admin/halaman', 'Konten mengandung tautan yang tidak diizinkan.', 'err');
  if (looksLikeSqlInjection(title) || looksLikeSqlInjection(slug)) selesai('/admin/halaman', 'Input tidak valid.', 'err');
  const body = sanitizeHtml(rawBody);
  if (!slug || title.length < 2) selesai('/admin/halaman', 'Judul halaman minimal 2 karakter.', 'err');
  const page = await getOne<{ slug: string }>('pages', { select: 'slug', conds: [['slug', `eq.${slug}`]] });
  if (!page) selesai('/admin/halaman', 'Halaman tidak ditemukan.', 'err');
  await updateRows('pages', [['slug', `eq.${slug}`]], { title, body });
  await logAudit({ userId: user.id, action: 'page_update', entity: 'page', entityId: slug });
  selesai('/admin/halaman', `Halaman "${title}" disimpan.`);
}
