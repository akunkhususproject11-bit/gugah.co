import type { Article, Prisma, Role } from '@prisma/client';
import { prisma } from './prisma';
import { slugify } from './slug';

/** Sinkronkan tag artikel. Kontributor hanya boleh memakai tag yang sudah ada. */
export async function syncTags(
  articleId: string,
  names: string[],
  role: Role,
  tx: Prisma.TransactionClient = prisma
): Promise<void> {
  const uniq = Array.from(new Set(names.map((n) => String(n).trim()).filter(Boolean))).slice(0, 12);
  const ids: string[] = [];
  for (const raw of uniq) {
    const name = raw.slice(0, 40);
    const s = slugify(name);
    if (!s) continue;
    let tag = await tx.tag.findUnique({ where: { slug: s } });
    if (!tag) {
      if (role === 'kontributor') continue;
      tag = await tx.tag.create({ data: { name, slug: s, proposed: role === 'penulis' } });
    }
    ids.push(tag.id);
  }
  await tx.articleTag.deleteMany({ where: { articleId } });
  if (ids.length) {
    await tx.articleTag.createMany({ data: ids.map((tagId) => ({ articleId, tagId })) });
  }
}

/** Simpan snapshot revisi artikel. */
export async function saveRevision(
  tx: Prisma.TransactionClient,
  articleId: string,
  userId: string,
  snapshot: { title: string; excerpt: string; body: string; status: string },
  note: string
): Promise<void> {
  await tx.revision.create({
    data: { articleId, userId, snapshot, note: note.slice(0, 300) },
  });
}

export function statusSnapshot(a: Pick<Article, 'title' | 'excerpt' | 'body' | 'status'>) {
  return { title: a.title, excerpt: a.excerpt, body: a.body, status: a.status };
}
