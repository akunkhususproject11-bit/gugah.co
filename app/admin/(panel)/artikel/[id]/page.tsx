import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { ArticleStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canViewArticle, isEditor } from '@/lib/rbac';
import { ArticleEditor, type EditorRevision } from '@/components/admin/ArticleEditor';

export const metadata: Metadata = { title: 'Edit Artikel' };

type Props = { params: Promise<{ id: string }> };

export default async function EditArtikelPage({ params }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const { id } = await params;
  const article = await prisma.article.findUnique({
    where: { id },
    include: {
      category: { select: { id: true } },
      author: { select: { id: true, name: true } },
      editor: { select: { name: true } },
      tags: { include: { tag: { select: { name: true } } } },
      revisions: { orderBy: { createdAt: 'desc' }, take: 30, include: { user: { select: { name: true } } } },
    },
  });
  if (!article) notFound();
  if (!canViewArticle(user, article)) notFound();

  const [categories, media] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { id: true, name: true } }),
    prisma.media.findMany({
      where: isEditor(user.role) ? {} : { OR: [{ uploadedBy: user.id }, { articleId: article.id }] },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: { id: true, key: true, alt: true, credit: true },
    }),
  ]);

  const revisions: EditorRevision[] = article.revisions.map((r) => {
    const snap = r.snapshot as { status?: string };
    return {
      id: r.id,
      note: r.note,
      userName: r.user.name,
      createdAt: r.createdAt.toISOString(),
      status: snap?.status ?? article.status,
    };
  });

  return (
    <>
      <p style={{ marginTop: 0 }}>
        <a href="/admin/artikel">← Kembali ke daftar artikel</a>
      </p>
      <ArticleEditor
        article={{
          id: article.id,
          slug: article.slug,
          title: article.title,
          excerpt: article.excerpt,
          body: article.body,
          status: article.status,
          categoryId: article.categoryId,
          coverMediaId: article.coverMediaId,
          publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
          updatedAt: article.updatedAt.toISOString(),
          authorId: article.authorId,
          authorName: article.author.name,
          editorName: article.editor?.name ?? null,
          tags: article.tags.map((t) => t.tag.name),
        }}
        revisions={revisions}
        categories={categories}
        media={media}
        role={user.role}
        userId={user.id}
      />
    </>
  );
}
