import { countRows, getOne, getRows, rpc, type Cond } from './supabase';
import { hariIniWib } from './format';
import type { ArticleStatus, Category, Page } from './types';

const DAY = 24 * 3600 * 1000;

/** Kolom kartu artikel (daftar). */
const LIST_SELECT =
  'id,slug,title,excerpt,body,published_at,updated_at,category:categories!articles_category_id_fkey(name,slug),cover:media!articles_cover_media_id_fkey(key,alt,credit)';

/** Kolom artikel lengkap (halaman detail). */
const FULL_SELECT =
  'id,slug,title,excerpt,body,status,published_at,updated_at,created_at,category:categories!articles_category_id_fkey(id,name,slug),author:users!articles_author_id_fkey(name),editor:users!articles_editor_id_fkey(name),cover:media!articles_cover_media_id_fkey(key,alt,credit),tags:article_tags(tag:tags!article_tags_tag_id_fkey(id,name,slug,proposed))';

/** Artikel yang tampil publik: terbit, atau terjadwal yang waktunya sudah lewat. */
function terbitConds(now: Date = new Date()): Cond[] {
  return [
    ['status', 'in.(published,scheduled)'],
    ['published_at', `lte.${now.toISOString()}`],
  ];
}

function placementAktif(p: { startsAt: Date | null; endsAt: Date | null }, now: Date): boolean {
  if (p.startsAt && p.startsAt.getTime() > now.getTime()) return false;
  if (p.endsAt && p.endsAt.getTime() < now.getTime()) return false;
  return true;
}

function sudahTerbit(a: { status: ArticleStatus; publishedAt: Date | null }, now: Date): boolean {
  if (a.status !== 'published' && a.status !== 'scheduled') return false;
  return Boolean(a.publishedAt && a.publishedAt.getTime() <= now.getTime());
}

export type ArticleCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  publishedAt: Date | null;
  updatedAt: Date;
  category: { name: string; slug: string } | null;
  cover: { key: string; alt: string; credit: string } | null;
};

export type ArticleFull = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: ArticleStatus;
  publishedAt: Date | null;
  updatedAt: Date;
  createdAt: Date;
  category: { id: string; name: string; slug: string } | null;
  author: { name: string };
  editor: { name: string } | null;
  cover: { key: string; alt: string; credit: string } | null;
  tags: { tag: { id: string; name: string; slug: string } }[];
};

export function urlGambar(key: string | null | undefined): string {
  return key ? `/media/${key}` : '';
}

export async function getCategories(): Promise<Category[]> {
  return getRows<Category>('categories', { order: 'sort_order.asc,name.asc' });
}

export async function getNavCategories() {
  const all = await getCategories();
  const top = all.filter((c) => !c.parentId);
  return top.map((c) => ({ ...c, children: all.filter((x) => x.parentId === c.id) }));
}

export async function getBannerCategories(): Promise<Category[]> {
  const rows = await getRows<Category>('categories', {
    conds: [
      ['parent_id', 'is.null'],
      ['cover_key', 'not.is.null'],
    ],
    order: 'sort_order.asc',
  });
  // Urutan kartu kategori di beranda sesuai prototipe: Nasional, Daerah, Ekbis, Sport, Teknologi.
  const urutan = ['nasional', 'daerah', 'ekbis', 'sport', 'teknologi'];
  return rows
    .sort((a, b) => {
      const ia = urutan.indexOf(a.slug);
      const ib = urutan.indexOf(b.slug);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .slice(0, 5);
}

type PlacementWithArticle = {
  article: (ArticleCard & { status: ArticleStatus }) | null;
  startsAt: Date | null;
  endsAt: Date | null;
};

async function getPlacementArticles(type: string, limit?: number): Promise<ArticleCard[]> {
  const now = new Date();
  const rows = await getRows<PlacementWithArticle>('placements', {
    select: `starts_at,ends_at,article:articles!placements_article_id_fkey(${LIST_SELECT},status)`,
    conds: [['type', `eq.${type}`]],
    order: 'position.asc,created_at.asc',
  });
  const out = rows
    .filter((r) => r.article && placementAktif(r, now) && sudahTerbit(r.article, now))
    .map((r) => r.article as ArticleCard);
  return limit ? out.slice(0, limit) : out;
}

export async function getHeadlines(): Promise<ArticleCard[]> {
  return getPlacementArticles('headline', 4);
}

export async function getBreaking(): Promise<ArticleCard[]> {
  return getPlacementArticles('breaking');
}

export async function getRecommendations(): Promise<ArticleCard[]> {
  return getPlacementArticles('recommendation', 6);
}

/** "Berita Terbaru" di beranda: otomatis 30 artikel terbit terbaru, tanpa penempatan CMS. */
export async function getLatestHome(): Promise<ArticleCard[]> {
  return getRows<ArticleCard>('articles', {
    select: LIST_SELECT,
    conds: terbitConds(),
    order: 'published_at.desc',
    limit: 30,
  });
}

export type PopularArticle = ArticleCard & { views: number };

/** Berita terpopuler dari jumlah baca 7 hari terakhir, beserta jumlah baca. */
export async function getPopularWithViews(limit = 6): Promise<PopularArticle[]> {
  const today = hariIniWib();
  const mulai = new Date(today.getTime() - 6 * DAY);
  const sums = await rpc<{ article_id: string; total: number | string }[]>('gugah_popular_articles', {
    since: mulai.toISOString().slice(0, 10),
    lim: 12,
  });
  if (!sums?.length) return [];
  const ids = sums.map((s) => s.article_id);
  const articles = await getRows<ArticleCard>('articles', {
    select: LIST_SELECT,
    conds: [...terbitConds(), ['id', `in.(${ids.join(',')})`]],
  });
  const byId = new Map(articles.map((a) => [a.id, a]));
  const out: PopularArticle[] = [];
  for (const s of sums) {
    const a = byId.get(s.article_id);
    if (a && Number(s.total) > 0) out.push({ ...a, views: Number(s.total) });
    if (out.length >= limit) break;
  }
  return out;
}

/** 6 berita terpopuler dari jumlah baca 7 hari terakhir. */
export async function getPopular(): Promise<ArticleCard[]> {
  return getPopularWithViews(6);
}

export type StoryGroup = {
  name: string;
  highlight: boolean;
  items: ArticleCard[];
};

/** Story (galeri) di beranda: sorotan Rekomendasi + kategori yang dipilih editor. */
export async function getStories(): Promise<StoryGroup[]> {
  const now = new Date();
  const placements = await getRows<{
    categoryId: string | null;
    articleId: string | null;
    startsAt: Date | null;
    endsAt: Date | null;
    category: Category | null;
  }>('placements', {
    select: 'category_id,article_id,starts_at,ends_at,category:categories!placements_category_id_fkey(*)',
    conds: [['type', 'eq.story']],
    order: 'position.asc,created_at.asc',
  });
  const recs = await getRecommendations();
  const groups: StoryGroup[] = [];
  for (const p of placements) {
    if (!placementAktif(p, now)) continue;
    if (!p.categoryId) {
      if (recs.length) groups.push({ name: 'Rekomendasi', highlight: true, items: recs });
      continue;
    }
    const cat = p.category;
    if (!cat) continue;
    const items = await getRows<ArticleCard>('articles', {
      select: LIST_SELECT,
      conds: [...terbitConds(now), ['category_id', `eq.${cat.id}`]],
      order: 'published_at.desc',
      limit: 12,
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
  const row = await getOne<
    Omit<ArticleFull, 'tags'> & { tags: { tag: { id: string; name: string; slug: string; proposed: boolean } }[] }
  >('articles', {
    select: FULL_SELECT,
    conds: [...terbitConds(), ['slug', `eq.${slug}`]],
  });
  if (!row) return null;
  return {
    ...row,
    tags: (row.tags ?? [])
      .filter((t) => t.tag && !t.tag.proposed)
      .map((t) => ({ tag: { id: t.tag.id, name: t.tag.name, slug: t.tag.slug } })),
  };
}

/** Berita lainnya: utamakan artikel dengan tag yang sama, lengkapi sampai `take` dengan berita terbaru. */
export async function getRelated(article: ArticleFull, take = 6): Promise<ArticleCard[]> {
  const now = new Date();
  const seen = new Set<string>([article.id]);
  const out: ArticleCard[] = [];

  const tagIds = article.tags.map((t) => t.tag.id).filter(Boolean);
  if (tagIds.length) {
    const links = await getRows<{ articleId: string }>('article_tags', {
      select: 'article_id',
      conds: [['tag_id', `in.(${tagIds.join(',')})`]],
      limit: 500,
    });
    const counts = new Map<string, number>();
    for (const l of links) {
      if (l.articleId && !seen.has(l.articleId)) counts.set(l.articleId, (counts.get(l.articleId) ?? 0) + 1);
    }
    const ids = Array.from(counts.keys());
    if (ids.length) {
      const tagged = await getRows<ArticleCard>('articles', {
        select: LIST_SELECT,
        conds: [...terbitConds(now), ['id', `in.(${ids.join(',')})`]],
        order: 'published_at.desc',
        limit: 60,
      });
      tagged.sort((a, b) => {
        const d = (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0);
        if (d !== 0) return d;
        return (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0);
      });
      for (const a of tagged) {
        if (out.length >= take) break;
        if (seen.has(a.id)) continue;
        out.push(a);
        seen.add(a.id);
      }
    }
  }

  if (out.length < take) {
    const others = await getRows<ArticleCard>('articles', {
      select: LIST_SELECT,
      conds: [...terbitConds(now), ['id', `not.in.(${seen.size ? Array.from(seen).join(',') : article.id})`]],
      order: 'published_at.desc',
      limit: take - out.length,
    });
    for (const a of others) {
      if (out.length >= take) break;
      if (seen.has(a.id)) continue;
      out.push(a);
      seen.add(a.id);
    }
  }
  return out;
}

export async function searchArticles(q: string, limit = 30): Promise<ArticleCard[]> {
  const query = q.trim();
  if (!query) return [];
  const rows = await rpc<{ id: string; rank: number }[]>('gugah_search_articles', { q: query, lim: limit });
  if (!rows?.length) return [];
  const ids = rows.map((r) => r.id);
  const articles = await getRows<ArticleCard>('articles', {
    select: LIST_SELECT,
    conds: [['id', `in.(${ids.join(',')})`]],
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

export async function listPublished(
  p: ListParams
): Promise<{ items: ArticleCard[]; total: number; page: number; perPage: number; pages: number }> {
  const now = new Date();
  const perPage = Math.min(48, Math.max(1, p.perPage ?? 9));
  const page = Math.max(1, Math.floor(p.page ?? 1));
  const conds: Cond[] = terbitConds(now);
  if (p.categoryId) conds.push(['category_id', `eq.${p.categoryId}`]);
  if (p.dari || p.sampai) {
    const parts = [`published_at.lte.${(p.sampai ?? now).toISOString()}`];
    if (p.dari) parts.push(`published_at.gte.${p.dari.toISOString()}`);
    conds.push(['and', `(${parts.join(',')})`]);
  }
  const [total, items] = await Promise.all([
    countRows('articles', conds),
    getRows<ArticleCard>('articles', {
      select: LIST_SELECT,
      conds,
      order: 'published_at.desc',
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
  ]);
  return { items, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getPage(slug: string): Promise<Page | null> {
  return getOne<Page>('pages', { conds: [['slug', `eq.${slug}`]] });
}

export async function getSitemapData() {
  const now = new Date();
  const [articles, categories, pages] = await Promise.all([
    getRows<{ slug: string; updatedAt: Date }>('articles', {
      select: 'slug,updated_at',
      conds: terbitConds(now),
      order: 'published_at.desc',
    }),
    getRows<{ slug: string }>('categories', { select: 'slug' }),
    getRows<{ slug: string; updatedAt: Date }>('pages', { select: 'slug,updated_at' }),
  ]);
  return { articles, categories, pages };
}
