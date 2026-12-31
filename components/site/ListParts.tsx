import type { ArticleCard } from '@/lib/queries';
import { urlGambar } from '@/lib/queries';
import { formatTanggalBerita } from '@/lib/format';

/** Kartu berita untuk halaman kategori, indeks, pencarian, dan berita terkait. */
export function ArticleGrid({ items, overlay = false }: { items: ArticleCard[]; overlay?: boolean }) {
  return (
    <div className={`v-grid${overlay ? ' overlay' : ''}`}>
      {items.map((a) => (
        <a className="v-card" key={a.id} href={`/berita/${a.slug}`}>
          <div className="vc-media">
            <img src={urlGambar(a.cover?.key)} alt={a.cover?.alt || ''} loading="lazy" />
            {overlay && <span className="chip">{a.category?.name ?? 'Berita'}</span>}
          </div>
          <div>
            {!overlay && <span className="chip">{a.category?.name ?? 'Berita'}</span>}
            <h3>{a.title}</h3>
            <p className="meta">
              <svg>
                <use href="#i-clock" />
              </svg>
              {formatTanggalBerita(a.publishedAt)}
            </p>
          </div>
        </a>
      ))}
    </div>
  );
}

function Halaman({ pages, page }: { pages: number; page: number }): (number | string)[] {
  if (pages <= 1) return [];
  const nums = new Set<number>([1, pages, page - 1, page, page + 1]);
  const list = Array.from(nums)
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  const out: (number | string)[] = [];
  let prev = 0;
  for (const n of list) {
    if (n - prev > 1) out.push(`e${n}`);
    out.push(n);
    prev = n;
  }
  return out;
}

export function Pager({
  page,
  pages,
  basePath,
  query = {},
}: {
  page: number;
  pages: number;
  basePath: string;
  query?: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;
  const href = (n: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v) sp.set(k, v);
    if (n > 1) sp.set('page', String(n));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <nav className="v-pager" aria-label="Halaman">
      {page > 1 ? <a href={href(page - 1)}>‹ Sebelumnya</a> : <span className="off">‹ Sebelumnya</span>}
      {Halaman({ pages, page }).map((item) =>
        typeof item === 'number' ? (
          item === page ? (
            <span className="on" key={item} aria-current="page">
              {item}
            </span>
          ) : (
            <a href={href(item)} key={item}>
              {item}
            </a>
          )
        ) : (
          <span className="off" key={item}>
            …
          </span>
        )
      )}
      {page < pages ? <a href={href(page + 1)}>Berikutnya ›</a> : <span className="off">Berikutnya ›</span>}
    </nav>
  );
}
