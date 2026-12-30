import { prisma } from './prisma';
import type { Prisma } from '@prisma/client';
import { hariIniWib } from './format';

const DAY = 24 * 3600 * 1000;

/** Artikel yang tampil publik: terbit, atau terjadwal yang waktunya sudah lewat. */
function terbitWhere(now: Date = new Date()): Prisma.ArticleWhereInput {
  return {
    status: { in: ['published', 'scheduled'] },
    publishedAt: { lte: now },
  };
}

function placementAktif(now: Date = new Date()): Prisma.PlacementWhereInput {
  return {
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
    ],
  };
}

const articleListSelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  body: true,
  publishedAt: true,
  updatedAt: true,
  category: { select: { name: true, slug: true } },
  cover: { select: { key: true, alt: true, credit: true } },
} satisfies Prisma.ArticleSelect;

export type ArticleCard = Prisma.ArticleGetPayload<{ select: typeof articleListSelect }>;

export const articleFullSelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  body: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true } },
  author: { select: { name: true } },
  editor: { select: { name: true } },
  cover: { select: { key: true, alt: true, credit: true } },
  tags: { where: { tag: { proposed: false } }, select: { tag: { select: { name: true, slug: true } } } },
} satisfies Prisma.ArticleSelect;

export type ArticleFull = Prisma.ArticleGetPayload<{ select: typeof articleFullSelect }>;

export function urlGambar(key: string | null | undefined): string {
  return key ? `/media/${key}` : '';
}

export async function getCategories() {
  return prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
}

export async function getNavCategories() {
  const all = await getCategories();
  const top = all.filter((c) => !c.parentId);
  return top.map((c) => ({ ...c, children: all.filter((x) => x.parentId === c.id) }));
}

export async function getBannerCategories() {
  const rows = await prisma.category.findMany({
    where: { parentId: null, coverKey: { not: null } },
    orderBy: [{ sortOrder: 'asc' }],
  });
  // Urutan kartu kategori di beranda sesuai prototipe: Nasional, Daerah, Ekbis, Sport, Teknologi.
  const urutan = ['nasional', 'daerah', 'ekbis', 'sport', 'teknologi'];
  return rows.sort((a, b) => {
    const ia = urutan.indexOf(a.slug);
    const ib = urutan.indexOf(b.slug);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  }).slice(0, 5);
}

export async function getHeadlines(): Promise<ArticleCard[]> {
  const now = new Date();
  const rows = await prisma.placement.findMany({
    where: { type: 'headline', article: terbitWhere(now), ...placementAktif(now) },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    include: { article: { select: articleListSelect } },
    take: 4,
  });
  return rows.map((r) => r.article!).filter(Boolean);
}

export async function getBreaking(): Promise<ArticleCard[]> {
  const now = new Date();
  const rows = await prisma.placement.findMany({
    where: { type: 'breaking', article: terbitWhere(now), ...placementAktif(now) },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    include: { article: { select: articleListSelect } },
  });
  return rows.map((r) => r.article!).filter(Boolean);
}

export async function getRecommendations(): Promise<ArticleCard[]> {
  const now = new Date();
  const rows = await prisma.placement.findMany({
    where: { type: 'recommendation', article: terbitWhere(now), ...placementAktif(now) },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    include: { article: { select: articleListSelect } },
  });
  return rows.map((r) => r.article!).filter(Boolean);
}

/** "Berita Terbaru" di beranda: otomatis 3 artikel terbit terbaru, tanpa penempatan CMS. */
export async function getLatestHome(): Promise<ArticleCard[]> {
  return prisma.article.findMany({
    where: terbitWhere(),
    orderBy: { publishedAt: 'desc' },
    select: articleListSelect,
    take: 3,
  });
}

/** 5 berita terpopuler dari jumlah baca 7 hari terakhir. */
export async function getPopular(): Promise<ArticleCard[]> {
  const today = hariIniWib();
  const mulai = new Date(today.getTime() - 6 * DAY);
  const sums = await prisma.articleView.groupBy({
    by: ['articleId'],
    where: { date: { gte: mulai } },
    _sum: { count: true },
    orderBy: { _sum: { count: 'desc' } },
    take: 12,
  });
  if (!sums.length) return [];
  const now = new Date();
  const articles = await prisma.article.findMany({
    where: { ...terbitWhere(now), id: { in: sums.map((s) => s.articleId) } },
    select: articleListSelect,
  });
  const byId = new Map(articles.map((a) => [a.id, a]));
  const out: ArticleCard[] = [];
  for (const s of sums) {
    const a = byId.get(s.articleId);
    if (a && (s._sum.count ?? 0) > 0) out.push(a);
    if (out.length >= 5) break;
  }
  return out;
}

export type StoryGroup = {
  name: string;
  highlight: boolean;
  items: ArticleCard[];
};

/** Story (galeri) di beranda: sorotan Rekomendasi + kategori yang dipilih editor. */
export async function getStories(): Promise<StoryGroup[]> {
  const now = new Date();
  const placements = await prisma.placement.findMany({
    where: { type: 'story', ...placementAktif(now) },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    include: { category: true },
  });
  const recs = await getRecommendations();
  const groups: StoryGroup[] = [];
  for (const p of placements) {
    if (!p.categoryId) {
      if (recs.length) groups.push({ name: 'Rekomendasi', highlight: true, items: recs });
      continue;
    }
    const cat = p.category;
    if (!cat) continue;
    const items = await prisma.article.findMany({
      where: { ...terbitWhere(now), categoryId: cat.id },
      orderBy: { publishedAt: 'desc' },
      select: articleListSelect,
      take: 12,
    });
    if (!items.length) continue;
    // Artikel utama (lead) ada di posisi pertama bila diisi editor.
    if (p.articleId) {
      const idx = items.findIndex((a) => a.id === p.articleId);
      if (idx > 0) {
        const [lead] = items.splice(idx, 1);
        items.unshift(lead);
      }
    }
    groups.push({ name: cat.name, highlight: false, items });
  }
  return groups;
}

export async function getArticleBySlug(slug: string): Promise<ArticleFull | null> {
  return prisma.article.findFirst({
    where: { slug, ...terbitWhere() },
    select: articleFullSelect,
  });
}

export async function getRelated(article: ArticleFull, take = 4): Promise<ArticleCard[]> {
  const now = new Date();
  if (article.category) {
    const same = await prisma.article.findMany({
      where: { ...terbitWhere(now), categoryId: article.category.id, id: { not: article.id } },
      orderBy: { publishedAt: 'desc' },
      select: articleListSelect,
      take,
    });
    if (same.length >= take) return same;
    const others = await prisma.article.findMany({
      where: { ...terbitWhere(now), id: { notIn: [article.id, ...same.map((a) => a.id)] } },
      orderBy: { publishedAt: 'desc' },
      select: articleListSelect,
      take: take - same.length,
    });
    return [...same, ...others];
  }
  return prisma.article.findMany({
    where: { ...terbitWhere(now), id: { not: article.id } },
    orderBy: { publishedAt: 'desc' },
    select: articleListSelect,
    take,
  });
}

export async function searchArticles(q: string, limit = 30): Promise<ArticleCard[]> {
  const query = q.trim();
  if (!query) return [];
  const rows = await prisma.$queryRaw<{ id: string; rank: number }[]>`
    SELECT id, ts_rank(search_vector, websearch_to_tsquery('indonesian', ${query})) AS rank
    FROM articles
    WHERE status IN ('published', 'scheduled')
      AND published_at <= now()
      AND search_vector @@ websearch_to_tsquery('indonesian', ${query})
    ORDER BY rank DESC, published_at DESC NULLS LAST
    LIMIT ${limit}
  `;
  if (!rows.length) return [];
  const articles = await prisma.article.findMany({
    where: { id: { in: rows.map((r) => r.id) } },
    select: articleListSelect,
  });
  const byId = new Map(articles.map((a) => [a.id, a]));
  return rows.map((r) => byId.get(r.id)).filter((a): a is ArticleCard => Boolean(a));
}

export type ListParams = {
  categoryId?: string | null;
  page?: number;
  perPage?: number;
  dari?: Date | null;
  sampai?: Date | null;
};

export async function listPublished(p: ListParams): Promise<{ items: ArticleCard[]; total: number; page: number; perPage: number; pages: number }> {
  const now = new Date();
  const perPage = Math.min(48, Math.max(1, p.perPage ?? 9));
  const page = Math.max(1, Math.floor(p.page ?? 1));
  const where: Prisma.ArticleWhereInput = {
    ...terbitWhere(now),
    ...(p.categoryId ? { categoryId: p.categoryId } : {}),
  };
  if (p.dari || p.sampai) {
    where.publishedAt = {
      lte: p.sampai ?? now,
      ...(p.dari ? { gte: p.dari } : {}),
    };
  }
  const [total, items] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({
      where,
      orderBy: { publishedAt: 'desc' },
      select: articleListSelect,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);
  return { items, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getPage(slug: string) {
  return prisma.page.findUnique({ where: { slug } });
}

export async function getSitemapData() {
  const now = new Date();
  const [articles, categories, pages] = await Promise.all([
    prisma.article.findMany({ where: terbitWhere(now), select: { slug: true, updatedAt: true }, orderBy: { publishedAt: 'desc' } }),
    prisma.category.findMany({ select: { slug: true } }),
    prisma.page.findMany({ select: { slug: true, updatedAt: true } }),
  ]);
  return { articles, categories, pages };
}
