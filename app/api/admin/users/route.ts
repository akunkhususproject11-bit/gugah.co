import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import type { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { clientIp, guard, logAudit, readJson } from '@/lib/audit';
import { validatePassword, looksLikeSqlInjection, hasForbiddenContent, cleanText } from '@/lib/security';

const ROLES: Role[] = ['master_admin', 'editor', 'penulis', 'kontributor'];
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

/** GET /api/admin/users — daftar pengguna (hanya Master Admin). */
export async function GET(req: Request) {
  const g = await guard(req, ['master_admin']);
  if (g.res) return g.res;
  const items = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true, _count: { select: { articles: true } } },
  });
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

  const ada = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (ada) return err('Email sudah terdaftar.');

  const user = await prisma.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12), role, passwordChangedAt: new Date() },
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
  });
  await logAudit({ userId: g.user.id, action: 'user_create', entity: 'user', entityId: user.id, ip: clientIp(req) });
  return NextResponse.json({ ok: true, user }, { status: 201 });
}
