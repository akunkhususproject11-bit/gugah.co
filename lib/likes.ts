import { countRows, getOne } from './supabase';

/** Jumlah suka artikel dan status suka pengguna (false bila belum login). */
export async function getLikeInfo(articleId: string, userId?: string | null): Promise<{ count: number; liked: boolean }> {
  try {
    const count = await countRows('article_likes', [['article_id', `eq.${articleId}`]]);
    let liked = false;
    if (userId) {
      const row = await getOne<{ articleId: string }>('article_likes', {
        select: 'article_id',
        conds: [
          ['article_id', `eq.${articleId}`],
          ['user_id', `eq.${userId}`],
        ],
      });
      liked = Boolean(row);
    }
    return { count, liked };
  } catch {
    return { count: 0, liked: false };
  }
}
