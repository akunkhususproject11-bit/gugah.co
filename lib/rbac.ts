import type { Article, ArticleStatus, Role } from '@prisma/client';

export const ROLE_LABEL: Record<Role, string> = {
  master_admin: 'Master Admin',
  editor: 'Editor',
  penulis: 'Penulis',
  kontributor: 'Kontributor',
};

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  draft: 'Draf',
  review: 'Review',
  scheduled: 'Terjadwal',
  published: 'Terbit',
  archived: 'Diarsipkan',
};

export const TYPE_LABEL: Record<string, string> = {
  headline: 'Headline',
  breaking: 'Breaking News',
  recommendation: 'Rekomendasi',
  story: 'Story',
};

/** Master Admin dan Editor boleh review/terbitkan/jadwalkan/koreksi/arsipkan. */
export const isEditor = (role: Role) => role === 'master_admin' || role === 'editor';
export const isMasterAdmin = (role: Role) => role === 'master_admin';

/** Semua role boleh menulis draf dan mengajukan review. */
export const canWrite = (_role: Role) => true;

/** Edit artikel sendiri yang belum terbit (draf/review) untuk penulis & kontributor. */
export function canEditArticle(user: { id: string; role: Role }, article: Pick<Article, 'authorId' | 'status'>): boolean {
  if (isEditor(user.role)) return true;
  return article.authorId === user.id && (article.status === 'draft' || article.status === 'review');
}

export function canViewArticle(user: { id: string; role: Role }, article: Pick<Article, 'authorId'>): boolean {
  if (isEditor(user.role)) return true;
  return article.authorId === user.id;
}

/** Batas unggah foto kontributor: hanya untuk drafnya, maksimal 5 per artikel. */
export const KONTRIBUTOR_MAX_MEDIA = 5;
