import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { countRows } from '@/lib/supabase';
import { isEditor } from '@/lib/rbac';
import { AdminShell } from '@/components/admin/AdminShell';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const reviewCount = isEditor(user.role) ? await countRows('articles', [['status', 'eq.review']]) : 0;
  return (
    <AdminShell user={{ name: user.name, email: user.email, role: user.role }} reviewCount={reviewCount}>
      {children}
    </AdminShell>
  );
}
