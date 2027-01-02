// Kumpulan data untuk halaman CMS > Analisis.
// Sumber: article_views (jumlah baca harian), article_read_stats (waktu baca),
// live_readers (pembaca aktif + perangkat). Semua aman bila tabel baru belum dibuat.

import { getRows, rpc, type Cond } from './supabase';
import { hariIniWib } from './format';

const DAY = 24 * 3600 * 1000;

/** Palet hijau untuk grafik. */
export const CHART_COLORS = ['#4ade80', '#a3e635', '#2dd4bf', '#86efac', '#facc15', '#22c55e', '#14b8a6'];
const REST_COLOR = '#5f8f78';
const DEVICE_COLOR: Record<string, string> = { Ponsel: '#4ade80', Desktop: '#2dd4bf', Tablet: '#a3e635' };

export function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY);
}

type ViewRow = { articleId: string; date: Date; count: number };
type ArticleRow = {
  id: string;
  title: string;
  slug: string;
  categoryId: string | null;
  cover: { key: string } | null;
};
type CategoryRow = { id: string; name: string; slug: string; coverKey: string | null; parentId: string | null };
type ReadRow = {
  articleId: string;
  date: Date;
  sessions: number;
  totalSeconds: number | string;
  maxSeconds: number | string;
};

export type CategorySlice = {
  key: string;
  name: string;
  slug: string;
  coverKey: string | null;
  views: number;
  color: string;
};

export type TrendSeries = { name: string; color: string; values: number[] };
export type TopArticle = {
  id: string;
  title: string;
  slug: string;
  views: number;
  categoryName: string;
  coverKey: string | null;
};
export type ReadTime = {
  avgSeconds: number;
  maxSeconds: number;
  prevAvgSeconds: number;
  sessions: number;
  daily: number[];
};
export type DeviceSlice = { name: string; total: number; color: string };
export type LiveArticle = { id: string; slug: string; title: string; online: number };

export type AnalyticsData = {
  period: number;
  from: string;
  to: string;
  online: number | null;
  today: number;
  yesterday: number;
  periodTotal: number;
  spark: number[];
  sparkLabels: string[];
  categories: CategorySlice[];
  trendDates: string[];
  trend: TrendSeries[];
  topArticles: TopArticle[];
  readTime: ReadTime | null;
  devices: DeviceSlice[];
  liveArticles: LiveArticle[];
  liveReady: boolean;
};

export type LiveSnapshot = { online: number | null; today: number; yesterday: number; articles: LiveArticle[] };

/** Ambil semua baris (melewati batas 1000 baris PostgREST). */
async function fetchAll<T>(
  table: string,
  opts: { select: string; conds: Cond[]; order?: string },
  maxPages = 20
): Promise<T[]> {
  const pageSize = 1000;
  const out: T[] = [];
  for (let i = 0; i < maxPages; i++) {
    const rows = await getRows<T>(table, {
      select: opts.select,
      conds: opts.conds,
      order: opts.order,
      limit: pageSize,
      offset: i * pageSize,
    });
    out.push(...rows);
    if (rows.length < pageSize) break;
  }
  return out;
}

function toNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function formatDateLabel(key: string): string {
  const d = new Date(key + 'T00:00:00Z');
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(d);
}

export function formatShortDate(key: string): string {
  return formatDateLabel(key);
}

/** Ringkasan cepat untuk pembaruan realtime di halaman Analisis. */
export async function getLiveSnapshot(): Promise<LiveSnapshot> {
  const today = hariIniWib();
  const tKey = dayKey(today);
  const yKey = dayKey(addDays(today, -1));

  const [onlineRes, rows, articleRes] = await Promise.all([
    rpc<{ online?: number | string }[] | { online?: number | string }>('gugah_live_count', { p_slug: null }).catch(() => null),
    getRows<{ date: Date; count: number }>('article_views', {
      select: 'date,count',
      conds: [['date', `in.(${yKey},${tKey})`]],
    }).catch(() => [] as { date: Date; count: number }[]),
    rpc<{ article_id?: string; slug?: string; title?: string; online?: number | string }[]>('gugah_live_articles', {
      p_limit: 8,
    }).catch(() => null),
  ]);

  const row = Array.isArray(onlineRes) ? onlineRes[0] : onlineRes;
  const online = row && row.online !== undefined && row.online !== null ? toNumber(row.online) : null;

  const articles: LiveArticle[] = Array.isArray(articleRes)
    ? articleRes
        .filter((a) => a && typeof a.slug === 'string' && typeof a.title === 'string')
        .map((a) => ({
          id: a.article_id ?? a.slug ?? '',
          slug: a.slug ?? '',
          title: a.title ?? '',
          online: toNumber(a.online),
        }))
    : [];

  let todayCount = 0;
  let yesterday = 0;
  for (const r of rows ?? []) {
    const k = dayKey(r.date);
    if (k === tKey) todayCount += toNumber(r.count);
    else if (k === yKey) yesterday += toNumber(r.count);
  }
  return { online, today: todayCount, yesterday, articles };
}

export async function getAnalytics(periodDays: number): Promise<AnalyticsData> {
  const period = periodDays === 30 ? 30 : 7;
  const today = hariIniWib();
  const endKey = dayKey(today);
  const start = addDays(today, -(period - 1));
  const startKey = dayKey(start);
  const prevStartKey = dayKey(addDays(start, -period));
  const prevEndKey = dayKey(addDays(start, -1));
  const todayLabels = Array.from({ length: period }, (_, i) => dayKey(addDays(start, i)));

  const [views, articles, cats, readRows, deviceRows, snapshot] = await Promise.all([
    fetchAll<ViewRow>('article_views', {
      select: 'article_id,date,count',
      conds: [
        ['date', `gte.${prevStartKey}`],
        ['date', `lte.${endKey}`],
      ],
      order: 'date.asc,article_id.asc',
    }),
    fetchAll<ArticleRow>('articles', {
      select: 'id,title,slug,category_id,cover:media!articles_cover_media_id_fkey(key)',
      conds: [],
      order: 'published_at.desc',
    }),
    getRows<CategoryRow>('categories', { select: 'id,name,slug,cover_key,parent_id', order: 'sort_order.asc,name.asc' }),
    fetchAll<ReadRow>('article_read_stats', {
      select: 'article_id,date,sessions,total_seconds,max_seconds',
      conds: [
        ['date', `gte.${prevStartKey}`],
        ['date', `lte.${endKey}`],
      ],
    }).catch(() => null),
    rpc<{ device?: string; total?: number | string }[]>('gugah_reader_devices', {}).catch(() => null),
    getLiveSnapshot(),
  ]);

  const catById = new Map(cats.map((c) => [c.id, c]));
  const artById = new Map(articles.map((a) => [a.id, a]));

  const dailyTotals = new Map<string, number>(todayLabels.map((d) => [d, 0]));
  const catTotals = new Map<string, number>();
  const articleTotals = new Map<string, number>();
  const perDateCat = new Map<string, number>();

  for (const v of views) {
    const k = dayKey(v.date);
    if (k >= prevStartKey && k <= prevEndKey) continue; // periode sebelumnya
    if (k < startKey || k > endKey) continue;
    const count = toNumber(v.count);
    if (count <= 0) continue;
    const art = artById.get(v.articleId);
    const catKey = art?.categoryId && catById.has(art.categoryId) ? art.categoryId : '__none';

    dailyTotals.set(k, (dailyTotals.get(k) ?? 0) + count);
    catTotals.set(catKey, (catTotals.get(catKey) ?? 0) + count);
    articleTotals.set(v.articleId, (articleTotals.get(v.articleId) ?? 0) + count);
    const pk = `${k}|${catKey}`;
    perDateCat.set(pk, (perDateCat.get(pk) ?? 0) + count);
  }

  // Klasifikasi per kategori (urut terbanyak), warna konsisten untuk semua grafik.
  const fullCategories: CategorySlice[] = Array.from(catTotals.entries())
    .map(([key, viewsCount]) => {
      const c = catById.get(key);
      return {
        key,
        name: c?.name ?? 'Lainnya',
        slug: c?.slug ?? 'lainnya',
        coverKey: c?.coverKey ?? null,
        views: viewsCount,
        color: REST_COLOR,
      };
    })
    .sort((a, b) => b.views - a.views)
    .map((c, i) => ({ ...c, color: CHART_COLORS[i % CHART_COLORS.length] }));

  const colorByKey = new Map(fullCategories.map((c) => [c.key, c.color]));

  let categories: CategorySlice[];
  if (fullCategories.length > 5) {
    const top = fullCategories.slice(0, 5);
    const restViews = fullCategories.slice(5).reduce((sum, c) => sum + c.views, 0);
    categories = [
      ...top,
      { key: '__rest', name: 'Lainnya', slug: 'lainnya', coverKey: null, views: restViews, color: REST_COLOR },
    ];
  } else {
    categories = fullCategories;
  }

  // Tren minat: 3 kategori teratas per hari pada periode terpilih.
  const trendCats = fullCategories.slice(0, 3);
  const trend: TrendSeries[] = trendCats.map((c) => ({
    name: c.name,
    color: colorByKey.get(c.key) ?? CHART_COLORS[0],
    values: todayLabels.map((d) => perDateCat.get(`${d}|${c.key}`) ?? 0),
  }));

  // Top artikel paling diminati.
  const topArticles: TopArticle[] = Array.from(articleTotals.entries())
    .map(([id, viewsCount]) => {
      const a = artById.get(id);
      if (!a) return null;
      const c = a.categoryId ? catById.get(a.categoryId) : null;
      return {
        id: a.id,
        title: a.title,
        slug: a.slug,
        views: viewsCount,
        categoryName: c?.name ?? 'Lainnya',
        coverKey: a.cover?.key ?? null,
      };
    })
    .filter((a): a is TopArticle => Boolean(a))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  // Waktu baca: periode ini vs periode sebelumnya.
  let readTime: ReadTime | null = null;
  if (readRows !== null) {
    let sessions = 0;
    let totalSeconds = 0;
    let maxSeconds = 0;
    let prevSessions = 0;
    let prevTotalSeconds = 0;
    const daily = new Map<string, { sessions: number; total: number }>(
      todayLabels.map((d) => [d, { sessions: 0, total: 0 }])
    );

    for (const r of readRows) {
      const k = dayKey(r.date);
      const ses = toNumber(r.sessions);
      const sec = toNumber(r.totalSeconds);
      const mx = toNumber(r.maxSeconds);
      if (k >= startKey && k <= endKey) {
        sessions += ses;
        totalSeconds += sec;
        if (mx > maxSeconds) maxSeconds = mx;
        const d = daily.get(k);
        if (d) {
          d.sessions += ses;
          d.total += sec;
        }
      } else if (k >= prevStartKey && k <= prevEndKey) {
        prevSessions += ses;
        prevTotalSeconds += sec;
      }
    }

    readTime = {
      avgSeconds: sessions > 0 ? Math.round(totalSeconds / sessions) : 0,
      maxSeconds,
      prevAvgSeconds: prevSessions > 0 ? Math.round(prevTotalSeconds / prevSessions) : 0,
      sessions,
      daily: todayLabels.map((d) => {
        const x = daily.get(d);
        return x && x.sessions > 0 ? Math.round(x.total / x.sessions) : 0;
      }),
    };
  }

  // Perangkat pembaca (24 jam terakhir).
  const deviceMap = new Map<string, number>();
  if (Array.isArray(deviceRows)) {
    for (const r of deviceRows) {
      const raw = typeof r.device === 'string' && r.device.trim() ? r.device.trim() : 'Desktop';
      const name = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      deviceMap.set(name, (deviceMap.get(name) ?? 0) + toNumber(r.total));
    }
  }
  const devices: DeviceSlice[] = Array.from(deviceMap.entries())
    .map(([name, total]) => ({ name, total, color: DEVICE_COLOR[name] ?? CHART_COLORS[0] }))
    .sort((a, b) => b.total - a.total);

  const sparkDates = todayLabels.slice(-7);
  const spark = sparkDates.map((d) => dailyTotals.get(d) ?? 0);

  return {
    period,
    from: startKey,
    to: endKey,
    online: snapshot.online,
    today: snapshot.today,
    yesterday: snapshot.yesterday,
    periodTotal: Array.from(dailyTotals.values()).reduce((a, b) => a + b, 0),
    spark,
    sparkLabels: sparkDates.map(formatDateLabel),
    categories,
    trendDates: todayLabels,
    trend,
    topArticles,
    readTime,
    devices,
    liveArticles: snapshot.articles,
    liveReady: snapshot.online !== null,
  };
}
