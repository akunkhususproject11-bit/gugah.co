'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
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
  const ada = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
  if (ada) selesai('/admin/kategori', 'Slug kategori sudah dipakai.', 'err');
  const parentId = str(fd, 'parentId') || null;
  if (parentId) {
    const p = await prisma.category.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) selesai('/admin/kategori', 'Kategori induk tidak ditemukan.', 'err');
  }
  const sortOrder = Number(str(fd, 'sortOrder')) || 0;
  const c = await prisma.category.create({ data: { name, slug, parentId, sortOrder } });
  await logAudit({ userId: user.id, action: 'category_create', entity: 'category', entityId: c.id });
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
  const kategori = await prisma.category.findUnique({ where: { id }, include: { children: { select: { id: true } } } });
  if (!kategori) selesai('/admin/kategori', 'Kategori tidak ditemukan.', 'err');
  const bentrok = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
  if (bentrok && bentrok.id !== id) selesai('/admin/kategori', 'Slug kategori sudah dipakai.', 'err');
  let parentId = str(fd, 'parentId') || null;
  if (parentId === id) selesai('/admin/kategori', 'Kategori tidak boleh menjadi induk dirinya sendiri.', 'err');
  if (parentId && kategori.children.some((c) => c.id === parentId)) {
    selesai('/admin/kategori', 'Kategori tidak boleh menjadi induk dari induknya sendiri.', 'err');
  }
  if (parentId) {
    const p = await prisma.category.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!p) parentId = null;
  }
  const sortOrder = Number(str(fd, 'sortOrder')) || 0;
  await prisma.category.update({ where: { id }, data: { name, slug, parentId, sortOrder } });
  await logAudit({ userId: user.id, action: 'category_update', entity: 'category', entityId: id });
  selesai('/admin/kategori', `Kategori "${name}" diperbarui.`);
}

export async function hapusKategori(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const kategori = await prisma.category.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!kategori) selesai('/admin/kategori', 'Kategori tidak ditemukan.', 'err');
  await prisma.category.delete({ where: { id } });
  await logAudit({ userId: user.id, action: 'category_delete', entity: 'category', entityId: id });
  selesai('/admin/kategori', `Kategori "${kategori.name}" dihapus.`);
}

export async function setujuiTag(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const tag = await prisma.tag.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!tag) selesai('/admin/kategori', 'Tag tidak ditemukan.', 'err');
  await prisma.tag.update({ where: { id }, data: { proposed: false } });
  await logAudit({ userId: user.id, action: 'tag_approve', entity: 'tag', entityId: id });
  selesai('/admin/kategori', `Tag "${tag.name}" disetujui dan tampil di artikel.`);
}

export async function hapusTag(fd: FormData): Promise<void> {
  const user = await wajibEditor();
  const id = str(fd, 'id');
  const tag = await prisma.tag.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!tag) selesai('/admin/kategori', 'Tag tidak ditemukan.', 'err');
  await prisma.tag.delete({ where: { id } });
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
  const page = await prisma.page.findUnique({ where: { slug }, select: { slug: true } });
  if (!page) selesai('/admin/halaman', 'Halaman tidak ditemukan.', 'err');
  await prisma.page.update({ where: { slug }, data: { title, body } });
  await logAudit({ userId: user.id, action: 'page_update', entity: 'page', entityId: slug });
  selesai('/admin/halaman', `Halaman "${title}" disimpan.`);
}
