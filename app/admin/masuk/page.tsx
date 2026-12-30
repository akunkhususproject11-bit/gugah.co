import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { LoginForm } from '@/components/admin/LoginForm';

export const metadata: Metadata = { title: 'Masuk' };

export default async function MasukPage() {
  const user = await getCurrentUser();
  if (user) redirect('/admin');
  return <LoginForm />;
}
