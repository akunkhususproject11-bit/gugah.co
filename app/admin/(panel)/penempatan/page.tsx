import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows } from '@/lib/supabase';
import type { ArticleStatus, PlacementType } from '@/lib/types';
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
    getRows<{
      id: string;
      type: PlacementType;
      position: number;
      startsAt: Date | null;
      endsAt: Date | null;
      articleId: string | null;
      categoryId: string | null;
      article: { id: string; title: string; slug: string; status: ArticleStatus } | null;
      category: { id: string; name: string } | null;
    }>('placements', {
      order: 'type.asc,position.asc,created_at.asc',
      select:
        'id,type,position,starts_at,ends_at,article_id,category_id,article:articles!placements_article_id_fkey(id,title,slug,status),category:categories!placements_category_id_fkey(id,name)',
    }),
    getRows<{ id: string; title: string; status: ArticleStatus; categoryId: string | null }>('articles', {
      conds: [['status', 'in.(published,scheduled)']],
      order: 'published_at.desc',
      select: 'id,title,status,category_id',
    }),
    getRows<{ id: string; name: string }>('categories', {
      order: 'sort_order.asc,name.asc',
      select: 'id,name',
    }),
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
