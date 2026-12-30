import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isEditor, isMasterAdmin } from '@/lib/rbac';
import { MediaManager, type MediaItem } from '@/components/admin/MediaManager';
import { AdmHero } from '@/components/admin/AdmHero';

export const metadata: Metadata = { title: 'Media Library' };

export default async function AdminMediaPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const editor = isEditor(user.role);

  const [media, articles] = await Promise.all([
    prisma.media.findMany({
      where: editor ? {} : { uploadedBy: user.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { uploader: { select: { name: true } }, article: { select: { id: true, title: true } } },
    }),
    prisma.article.findMany({
      where: editor ? {} : { authorId: user.id, status: { in: ['draft', 'review'] } },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: { id: true, title: true, status: true },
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
