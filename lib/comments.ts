import { getRows } from './supabase';

export type CommentRow = {
  id: string;
  body: string;
  createdAt: Date | string;
  author: { name: string } | null;
};

/** Daftar komentar artikel (terlama di atas). Mengembalikan [] bila tabel belum dibuat. */
export async function getComments(articleId: string): Promise<{ id: string; body: string; createdAt: string; author: { name: string } }[]> {
  try {
    const rows = await getRows<CommentRow>('comments', {
      select: 'id,body,created_at,author:users!comments_user_id_fkey(name)',
      conds: [['article_id', `eq.${articleId}`]],
      order: 'created_at.asc',
      limit: 200,
    });
    return rows.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      author: { name: r.author?.name ?? 'Pembaca' },
    }));
  } catch {
    return [];
  }
}
