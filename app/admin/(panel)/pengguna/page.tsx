import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows } from '@/lib/supabase';
import type { Role } from '@/lib/types';
import { getCurrentUser } from '@/lib/auth';
import { isMasterAdmin } from '@/lib/rbac';
import { UserManager, type UserItem } from '@/components/admin/UserManager';
import { AdmHero } from '@/components/admin/AdmHero';

export const metadata: Metadata = { title: 'Pengguna' };

export default async function AdminPenggunaPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isMasterAdmin(user.role)) redirect('/admin');
  const users = await getRows<{
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
    createdAt: Date;
    articles: { id: string }[];
  }>('users', {
    order: 'created_at.asc',
    select: 'id,name,email,role,is_active,created_at,articles:articles!articles_author_id_fkey(id)',
  });
  const initial: UserItem[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    articles: u.articles?.length ?? 0,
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
