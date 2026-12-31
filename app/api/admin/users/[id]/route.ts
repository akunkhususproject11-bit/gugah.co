import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import type { Role, User } from '@/lib/types';
import { countRows, deleteRows, getOne, updateRows } from '@/lib/supabase';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { validatePassword, looksLikeSqlInjection, hasForbiddenContent, cleanText, isValidEmail } from '@/lib/security';

type Ctx = { params: Promise<{ id: string }> };
const ROLES: Role[] = ['master_admin', 'editor', 'penulis', 'kontributor'];
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function masterAktifLain(excludeId: string): Promise<number> {
  return countRows('users', [
    ['role', 'eq.master_admin'],
    ['is_active', 'eq.true'],
    ['id', `neq.${excludeId}`],
  ]);
}

/** PATCH /api/admin/users/[id] { name?, role?, isActive?, password? } — hanya Master Admin. */
export async function PATCH(req: Request, { params }: Ctx) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const { id } = await params;
  const target = await getOne<User>('users', { conds: [['id', `eq.${id}`]] });
  if (!target) return err('Pengguna tidak ditemukan.', 404);
  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return err('Data tidak valid.');

  const data: Record<string, unknown> = {};
  if (typeof body.name === 'string') {
    const name = cleanText(body.name, 100);
    if (name.length < 2) return err('Nama minimal 2 karakter.');
    if (hasForbiddenContent(name)) return err('Nama mengandung tautan yang tidak diizinkan.');
    if (looksLikeSqlInjection(name)) return err('Input tidak valid.');
    data.name = name;
  }
  if (typeof body.email === 'string') {
    const email = body.email.trim().toLowerCase().slice(0, 254);
    if (!isValidEmail(email)) return err('Email tidak valid.');
    if (looksLikeSqlInjection(email)) return err('Input tidak valid.');
    const bentrok = await getOne<{ id: string }>('users', { select: 'id', conds: [['email', `eq.${email}`]] });
    if (bentrok && bentrok.id !== target.id) return err('Email sudah dipakai akun lain.');
    data.email = email;
  }
  if (typeof body.role === 'string') {
    if (!ROLES.includes(body.role as Role)) return err('Peran tidak valid.');
    data.role = body.role as Role;
  }
  if (typeof body.isActive === 'boolean') data.isActive = body.isActive;
  if (typeof body.password === 'string') {
    const vp = validatePassword(body.password, { email: target.email, name: target.name });
    if (!vp.ok) return err(vp.error || 'Kata sandi tidak valid.');
    data.passwordHash = await bcrypt.hash(body.password, 12);
    data.passwordChangedAt = new Date();
  }

  // Minimal harus selalu ada 1 akun Master Admin aktif.
  const nextRole = (data.role as Role | undefined) ?? target.role;
  const nextActive = typeof body.isActive === 'boolean' ? body.isActive : target.isActive;
  const wasActiveMaster = target.role === 'master_admin' && target.isActive;
  const willBeActiveMaster = nextRole === 'master_admin' && nextActive;
  if (wasActiveMaster && !willBeActiveMaster) {
    const lain = await masterAktifLain(target.id);
    if (lain < 1) return err('Minimal harus ada 1 Master Admin aktif.');
  }

  // Reset kata sandi atau perubahan peran oleh admin lain mencabut sesi lama pengguna.
  const cabutSesi = target.id !== g.user.id && (typeof body.password === 'string' || (typeof body.role === 'string' && body.role !== target.role));

  const [updated] = await updateRows<User>('users', [['id', `eq.${target.id}`]], data, {
    select: 'id,name,email,role,is_active,created_at',
  });
  if (cabutSesi || nextActive === false) {
    await deleteRows('sessions', [['user_id', `eq.${target.id}`]]);
  }
  const user = {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    role: updated.role,
    isActive: updated.isActive,
    createdAt: updated.createdAt,
  };
  await logAudit({ userId: g.user.id, action: 'user_update', entity: 'user', entityId: target.id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, user });
}

/** DELETE /api/admin/users/[id] — hapus permanen akun (hanya Master Admin). */
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const { id } = await params;
  if (id === g.user.id) return err('Anda tidak dapat menghapus akun sendiri.');
  const target = await getOne<User>('users', { conds: [['id', `eq.${id}`]] });
  if (!target) return err('Pengguna tidak ditemukan.', 404);
  const articles = await countRows('articles', [['author_id', `eq.${target.id}`]]);
  if (articles > 0) {
    return err('Pengguna masih memiliki artikel. Nonaktifkan akun atau pindahkan artikel terlebih dahulu.');
  }
  await deleteRows('users', [['id', `eq.${target.id}`]]);
  await logAudit({ userId: g.user.id, action: 'user_delete', entity: 'user', entityId: id, ip: clientIp(req) });
  return NextResponse.json({ ok: true });
}
