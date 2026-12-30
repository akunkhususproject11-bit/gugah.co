import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isEditor } from '@/lib/rbac';
import { ArticleEditor } from '@/components/admin/ArticleEditor';

export const metadata: Metadata = { title: 'Tulis Artikel' };

export default async function ArtikelBaruPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const [categories, media] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { id: true, name: true } }),
    prisma.media.findMany({
      where: isEditor(user.role) ? {} : { uploadedBy: user.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, key: true, alt: true, credit: true },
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
