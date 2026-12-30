import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isEditor } from '@/lib/rbac';
import { PlacementManager, type PlacementItem } from '@/components/admin/PlacementManager';
import { AdmHero } from '@/components/admin/AdmHero';

export const metadata: Metadata = { title: 'Penempatan' };

export default async function AdminPenempatanPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isEditor(user.role)) redirect('/admin');

  const [placements, articles, categories] = await Promise.all([
    prisma.placement.findMany({
      orderBy: [{ type: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }],
      include: {
        article: { select: { id: true, title: true, slug: true, status: true } },
        category: { select: { id: true, name: true } },
      },
    }),
    prisma.article.findMany({
      where: { status: { in: ['published', 'scheduled'] } },
      orderBy: { publishedAt: 'desc' },
      select: { id: true, title: true, status: true, categoryId: true },
    }),
    prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { id: true, name: true } }),
  ]);

  const initial: PlacementItem[] = placements.map((p) => ({
    id: p.id,
    type: p.type,
    position: p.position,
    startsAt: p.startsAt ? p.startsAt.toISOString() : null,
    endsAt: p.endsAt ? p.endsAt.toISOString() : null,
    articleId: p.articleId,
    categoryId: p.categoryId,
    articleTitle: p.article?.title ?? null,
    articleSlug: p.article?.slug ?? null,
    articleStatus: p.article?.status ?? null,
    categoryName: p.category?.name ?? null,
  }));

  return (
    <>
      <AdmHero
        icon="monitor"
        title="Penempatan Beranda"
        subtitle="Kelola headline, breaking news, berita terbaru, rekomendasi, dan story. Perubahan langsung tampil di beranda."
      />
      <PlacementManager initial={initial} articles={articles} categories={categories} />
    </>
  );
}
