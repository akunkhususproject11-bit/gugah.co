import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows, type Cond } from '@/lib/supabase';
import type { ArticleStatus } from '@/lib/types';
import { getCurrentUser } from '@/lib/auth';
import { isEditor, isMasterAdmin } from '@/lib/rbac';
import { MediaManager, type MediaItem } from '@/components/admin/MediaManager';
import { AdmHero } from '@/components/admin/AdmHero';

export const metadata: Metadata = { title: 'Media Library' };

export default async function AdminMediaPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const editor = isEditor(user.role);

  const mediaConds: Cond[] = editor ? [] : [['uploaded_by', `eq.${user.id}`]];
  const articleConds: Cond[] = editor
    ? []
    : [
        ['author_id', `eq.${user.id}`],
        ['status', 'in.(draft,review)'],
      ];
  const [media, articles] = await Promise.all([
    getRows<{
      id: string;
      key: string;
      mime: string;
      width: number;
      height: number;
      alt: string;
      credit: string;
      createdAt: Date;
      articleId: string | null;
      uploader: { name: string };
      article: { id: string; title: string } | null;
    }>('media', {
      conds: mediaConds,
      order: 'created_at.desc',
      limit: 200,
      select: '*,uploader:users!media_uploaded_by_fkey(name),article:articles!media_article_id_fkey(id,title)',
    }),
    getRows<{ id: string; title: string; status: ArticleStatus }>('articles', {
      conds: articleConds,
      order: 'updated_at.desc',
      limit: 100,
      select: 'id,title,status',
    }),
  ]);

  const initial: MediaItem[] = media.map((m) => ({
    id: m.id,
    key: m.key,
    mime: m.mime,
    width: m.width,
    height: m.height,
    alt: m.alt,
    credit: m.credit,
    createdAt: m.createdAt.toISOString(),
    uploader: m.uploader.name,
    articleId: m.articleId,
    articleTitle: m.article?.title ?? null,
  }));

  return (
    <>
      <AdmHero
        icon="image"
        title="Media Library"
        subtitle="Unggah foto, lengkapi alt text dan kredit. Setiap unggahan otomatis dibuatkan crop 16:9 dan 9:16."
      />
      <MediaManager initial={initial} role={user.role} articles={articles} canDelete={isMasterAdmin(user.role)} />
    </>
  );
}
