// Tipe domain pengganti tipe Prisma.

export type Role = 'master_admin' | 'editor' | 'penulis' | 'kontributor';
export type ArticleStatus = 'draft' | 'review' | 'scheduled' | 'published' | 'archived';
export type PlacementType = 'headline' | 'breaking' | 'recommendation' | 'story' | 'latest';

export type User = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  totpSecret: string | null;
  isActive: boolean;
  failedLoginCount: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  passwordChangedAt: Date | null;
  createdAt: Date;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  tagline: string;
  icon: string;
  coverKey: string | null;
};

export type Article = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: ArticleStatus;
  categoryId: string | null;
  authorId: string;
  editorId: string | null;
  coverMediaId: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Media = {
  id: string;
  key: string;
  mime: string;
  width: number;
  height: number;
  alt: string;
  credit: string;
  uploadedBy: string;
  articleId: string | null;
  createdAt: Date;
};

export type Placement = {
  id: string;
  type: PlacementType;
  articleId: string | null;
  categoryId: string | null;
  position: number;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
};

export type Tag = {
  id: string;
  name: string;
  slug: string;
  proposed: boolean;
  createdAt: Date;
};

export type Page = {
  slug: string;
  title: string;
  body: string;
  updatedAt: Date;
};

export type Revision = {
  id: string;
  articleId: string;
  userId: string;
  snapshot: unknown;
  note: string;
  createdAt: Date;
};

export type AuditLog = {
  id: string;
  userId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  ip: string | null;
  userAgent: string | null;
  device: string | null;
  location: string | null;
  createdAt: Date;
};
