import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { ArticleStatus } from '@/lib/types';
import { getOne, getRows, type Cond } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth';
import { canViewArticle, isEditor } from '@/lib/rbac';
import { ArticleEditor, type EditorRevision } from '@/components/admin/ArticleEditor';

export const metadata: Metadata = { title: 'Edit Artikel' };

type Props = { params: Promise<{ id: string }> };

type EditArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: ArticleStatus;
  categoryId: string | null;
  coverMediaId: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  authorId: string;
  author: { id: string; name: string };
  editor: { name: string } | null;
  tags: { tag: { name: string } }[];
};

export default async function EditArtikelPage({ params }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const { id } = await params;
  const article = await getOne<EditArticle>('articles', {
    select:
      'id,slug,title,excerpt,body,status,category_id,cover_media_id,published_at,updated_at,author_id,author:users!articles_author_id_fkey(id,name),editor:users!articles_editor_id_fkey(name),tags:article_tags(tag:tags!article_tags_tag_id_fkey(name))',
    conds: [['id', `eq.${id}`]],
  });
  if (!article) notFound();
  if (!canViewArticle(user, article)) notFound();

  const mediaConds: Cond[] = isEditor(user.role)
    ? []
    : [
        ['or', `(uploaded_by.eq.${user.id},article_id.eq.${article.id})`],
      ];
  const [categories, media, revisionsRaw] = await Promise.all([
    getRows<{ id: string; name: string }>('categories', {
      order: 'sort_order.asc,name.asc',
      select: 'id,name',
    }),
    getRows<{ id: string; key: string; alt: string; credit: string }>('media', {
      conds: mediaConds,
      order: 'created_at.desc',
      limit: 300,
      select: 'id,key,alt,credit',
    }),
    getRows<{
      id: string;
      note: string;
      createdAt: Date;
      snapshot: { status?: string } | null;
      user: { name: string };
    }>('revisions', {
      select: 'id,note,created_at,snapshot,user:users!revisions_user_id_fkey(name)',
      conds: [['article_id', `eq.${article.id}`]],
      order: 'created_at.desc',
      limit: 30,
    }),
  ]);

  const revisions: EditorRevision[] = revisionsRaw.map((r) => ({
    id: r.id,
    note: r.note,
    userName: r.user.name,
    createdAt: r.createdAt.toISOString(),
    status: r.snapshot?.status ?? article.status,
  }));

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
