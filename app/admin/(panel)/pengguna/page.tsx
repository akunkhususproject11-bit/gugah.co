import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isMasterAdmin } from '@/lib/rbac';
import { UserManager, type UserItem } from '@/components/admin/UserManager';
import { AdmHero } from '@/components/admin/AdmHero';

export const metadata: Metadata = { title: 'Pengguna' };

export default async function AdminPenggunaPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isMasterAdmin(user.role)) redirect('/admin');
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true, _count: { select: { articles: true } } },
  });
  const initial: UserItem[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    articles: u._count.articles,
  }));
  return (
    <>
      <AdmHero
        icon="users"
        title="Pengguna & Peran"
        subtitle="Master Admin, Editor, Penulis, dan Kontributor. Minimal harus selalu ada 1 akun Master Admin aktif."
      />
      <UserManager initial={initial} currentUserId={user.id} />
    </>
  );
}
