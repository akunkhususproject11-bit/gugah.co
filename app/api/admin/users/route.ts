import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import type { Role } from '@/lib/types';
import { getOne, getRows, insertRows } from '@/lib/supabase';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { validatePassword, looksLikeSqlInjection, hasForbiddenContent, cleanText } from '@/lib/security';

const ROLES: Role[] = ['master_admin', 'editor', 'penulis', 'kontributor'];
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

type UserWithArticles = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  articles: { id: string }[];
};

/** GET /api/admin/users — daftar pengguna (hanya Master Admin). */
export async function GET(req: Request) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const rows = await getRows<UserWithArticles>('users', {
    select: 'id,name,email,role,is_active,created_at,articles:articles!articles_author_id_fkey(id)',
    order: 'created_at.asc',
  });
  const items = rows.map(({ articles, ...u }) => ({ ...u, _count: { articles: articles?.length ?? 0 } }));
  return NextResponse.json({ items });
}

/** POST /api/admin/users — buat akun (hanya Master Admin; kontributor tidak daftar sendiri). */
export async function POST(req: Request) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return err('Data tidak valid.');
  const name = cleanText(body.name, 100);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = body.role as Role;

  if (name.length < 2) return err('Nama minimal 2 karakter.');
  if (hasForbiddenContent(name)) return err('Nama mengandung tautan yang tidak diizinkan.');
  if (looksLikeSqlInjection(name)) return err('Input tidak valid.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Format email tidak valid.');
  if (looksLikeSqlInjection(email)) return err('Input tidak valid.');
  const vp = validatePassword(password, { email, name });
  if (!vp.ok) return err(vp.error || 'Kata sandi tidak valid.');
  if (!ROLES.includes(role)) return err('Peran tidak valid.');

  const ada = await getOne<{ id: string }>('users', { select: 'id', conds: [['email', `eq.${email}`]] });
  if (ada) return err('Email sudah terdaftar.');

  const [created] = await insertRows<{
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
    createdAt: Date;
  }>('users', [
    { name, email, passwordHash: await bcrypt.hash(password, 12), role, passwordChangedAt: new Date() },
  ]);
  const user = {
    id: created.id,
    name: created.name,
    email: created.email,
    role: created.role,
    isActive: created.isActive,
    createdAt: created.createdAt,
  };
  await logAudit({ userId: g.user.id, action: 'user_create', entity: 'user', entityId: user.id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, user }, { status: 201 });
}
