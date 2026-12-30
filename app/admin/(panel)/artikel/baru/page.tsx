import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows, type Cond } from '@/lib/supabase';
import type { Category } from '@/lib/types';
import { getCurrentUser } from '@/lib/auth';
import { isEditor } from '@/lib/rbac';
import { ArticleEditor } from '@/components/admin/ArticleEditor';

export const metadata: Metadata = { title: 'Tulis Artikel' };

export default async function ArtikelBaruPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const mediaConds: Cond[] = isEditor(user.role) ? [] : [['uploaded_by', `eq.${user.id}`]];
  const [categories, media] = await Promise.all([
    getRows<{ id: string; name: string }>('categories', { order: 'sort_order.asc,name.asc', select: 'id,name' }),
    getRows<{ id: string; key: string; alt: string; credit: string }>('media', {
      conds: mediaConds,
      order: 'created_at.desc',
      limit: 200,
      select: 'id,key,alt,credit',
    }),
  ]);
  return (
    <>
      <p style={{ marginTop: 0 }}>
        <a href="/admin/artikel">← Kembali ke daftar artikel</a>
      </p>
      <ArticleEditor article={null} revisions={[]} categories={categories} media={media} role={user.role} userId={user.id} />
    </>
  );
}
