import type { Article, Role } from './types';
import { deleteRows, getOne, insertRows } from './supabase';
import { slugify } from './slug';

/** Sinkronkan tag artikel. Kontributor hanya boleh memakai tag yang sudah ada. */
export async function syncTags(articleId: string, names: string[], role: Role): Promise<void> {
  const uniq = Array.from(new Set(names.map((n) => String(n).trim()).filter(Boolean))).slice(0, 12);
  const ids: string[] = [];
  for (const raw of uniq) {
    const name = raw.slice(0, 40);
    const s = slugify(name);
    if (!s) continue;
    let tag = await getOne<{ id: string }>('tags', { select: 'id', conds: [['slug', `eq.${s}`]] });
    if (!tag) {
      if (role === 'kontributor') continue;
      const created = await insertRows<{ id: string }>('tags', [{ name, slug: s, proposed: role === 'penulis' }]);
      tag = created[0];
    }
    if (tag) ids.push(tag.id);
  }
  await deleteRows('article_tags', [['article_id', `eq.${articleId}`]]);
  if (ids.length) {
    await insertRows('article_tags', ids.map((tagId) => ({ articleId, tagId })));
  }
}

/** Simpan snapshot revisi artikel. */
export async function saveRevision(
  articleId: string,
  userId: string,
  snapshot: { title: string; excerpt: string; body: string; status: string },
  note: string
): Promise<void> {
  await insertRows('revisions', [
    { articleId, userId, snapshot, note: note.slice(0, 300) },
  ]);
}

export function statusSnapshot(a: Pick<Article, 'title' | 'excerpt' | 'body' | 'status'>) {
  return { title: a.title, excerpt: a.excerpt, body: a.body, status: a.status };
}
