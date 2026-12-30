import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isEditor } from '@/lib/rbac';
import { AdminShell } from '@/components/admin/AdminShell';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const reviewCount = isEditor(user.role) ? await prisma.article.count({ where: { status: 'review' } }) : 0;
  return (
    <AdminShell user={{ name: user.name, email: user.email, role: user.role }} reviewCount={reviewCount}>
      {children}
    </AdminShell>
  );
}
