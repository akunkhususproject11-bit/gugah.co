import { Icon } from './Icon';
import { formatShortDate, type CategorySlice, type DeviceSlice, type ReadTime, type TopArticle, type TrendSeries } from '@/lib/analytics';

const fmt = (n: number) => new Intl.NumberFormat('id-ID').format(n);

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace('.', ',')} rb`;
  return fmt(n);
}

function formatDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

type DonutSlice = { label: string; value: number; color: string };

function Donut({
  slices,
  centerTop,
  centerBottom,
  label,
}: {
  slices: DonutSlice[];
  centerTop: string;
  centerBottom: string;
  label: string;
}) {
  const total = slices.reduce((a, b) => a + b.value, 0);
  const r = 42;
  const sw = 14;
  const c = 2 * Math.PI * r;
  const gap = 2.4;
  let offset = 0;

  return (
    <svg viewBox="0 0 120 120" className="anx-donut" role="img" aria-label={label}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(148,190,168,.16)" strokeWidth={sw} />
      {total > 0 &&
        slices
          .filter((s) => s.value > 0)
          .map((s, i) => {
            const len = (s.value / total) * c;
            const dash = Math.max(0.8, len - gap);
            const el = (
              <circle
                key={`${s.label}-${i}`}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={sw}
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              >
                <title>{`${s.label}: ${fmt(s.value)}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
      <text x="60" y="56" textAnchor="middle" className="anx-donut-big">
        {centerTop}
      </text>
      <text x="60" y="71" textAnchor="middle" className="anx-donut-sub">
        {centerBottom}
      </text>
    </svg>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="anx-empty">{children}</p>;
}

/** Klasifikasi jumlah baca per kategori berita. */
export function CategoryBreakdown({ items, total }: { items: CategorySlice[]; total: number }) {
  return (
    <section className="anx-card anx-classify">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="grid" />
          Klasifikasi Berdasarkan Berita
        </h2>
        <span className="anx-chip">Total Baca</span>
      </div>
      {items.length === 0 || total <= 0 ? (
        <Empty>Belum ada data pembaca pada periode ini.</Empty>
      ) : (
        <div className="anx-split">
          <Donut
            slices={items.map((it) => ({ label: it.name, value: it.views, color: it.color }))}
            centerTop={compact(total)}
            centerBottom="Total Baca"
            label="Klasifikasi pembaca berdasarkan kategori berita"
          />
          <ul className="anx-legend">
            {items.map((it) => {
              const pct = total > 0 ? (it.views / total) * 100 : 0;
              return (
                <li key={it.key}>
                  {it.coverKey ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="anx-legend-thumb" src={`/media/${it.coverKey}`} alt="" loading="lazy" />
                  ) : (
                    <span className="anx-dot" style={{ background: it.color }} aria-hidden="true" />
                  )}
                  <div className="grow">
                    <b>{it.name}</b>
                    <small>{fmt(it.views)} baca</small>
                  </div>
                  <em>{pct.toFixed(1).replace('.', ',')}%</em>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function niceMax(v: number): number {
  if (v <= 5) return 5;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

/** Tren minat pembaca per hari untuk 3 kategori teratas. */
export function TrendCard({ dates, series }: { dates: string[]; series: TrendSeries[] }) {
  const W = 640;
  const H = 224;
  const L = 42;
  const R = 12;
  const T = 14;
  const B = 28;
  const plotW = W - L - R;
  const plotH = H - T - B;

  const maxRaw = Math.max(1, ...series.flatMap((s) => s.values));
  const max = niceMax(maxRaw);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const x = (i: number) => (dates.length <= 1 ? L + plotW / 2 : L + (i / (dates.length - 1)) * plotW);
  const y = (v: number) => T + plotH - (v / max) * plotH;
  const labelStep = Math.max(1, Math.ceil(dates.length / 7));

  return (
    <section className="anx-card anx-trend">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="chart" />
          Tren Minat Pembaca
        </h2>
        {series.length > 0 && (
          <ul className="anx-inline-legend">
            {series.map((s) => (
              <li key={s.name}>
                <span className="anx-dot" style={{ background: s.color }} aria-hidden="true" />
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </div>

      {series.length === 0 || dates.length === 0 ? (
        <Empty>Belum ada data tren pada periode ini.</Empty>
      ) : (
        <div className="anx-chart-wrap">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="anx-linechart"
            role="img"
            aria-label="Tren jumlah baca per hari untuk kategori teratas"
          >
            {ticks.map((t) => {
              const yy = y(max * t);
              return (
                <g key={t}>
                  <line x1={L} x2={W - R} y1={yy} y2={yy} stroke="rgba(148,190,168,.14)" strokeDasharray="3 5" />
                  <text x={L - 8} y={yy + 4} textAnchor="end" className="anx-axis">
                    {compact(Math.round(max * t))}
                  </text>
                </g>
              );
            })}
            {series.map((s) => {
              const pts = s.values.map((v, i) => [x(i), y(v)] as const);
              const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
              const area = `${line} L ${x(dates.length - 1).toFixed(1)} ${T + plotH} L ${x(0).toFixed(1)} ${T + plotH} Z`;
              return (
                <g key={s.name}>
                  <path d={area} fill={s.color} fillOpacity="0.10" />
                  <path d={line} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  {pts.map((p, i) => (
                    <circle key={i} cx={p[0]} cy={p[1]} r="2.7" fill={s.color}>
                      <title>{`${s.name} • ${formatShortDate(dates[i])}: ${fmt(s.values[i])} baca`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
            {dates.map((d, i) => {
              if (i % labelStep !== 0 && i !== dates.length - 1) return null;
              return (
                <text key={d} x={x(i)} y={H - 8} textAnchor="middle" className="anx-axis">
                  {formatShortDate(d)}
                </text>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}

/** Daftar 5 artikel paling banyak dibaca pada periode terpilih. */
export function TopArticlesCard({ items }: { items: TopArticle[] }) {
  const max = items[0]?.views ?? 0;
  return (
    <section className="anx-card anx-top">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="star" />
          Top Artikel Paling Diminati
        </h2>
      </div>
      {items.length === 0 ? (
        <Empty>Belum ada artikel yang dibaca pada periode ini.</Empty>
      ) : (
        <ol className="anx-toplist">
          {items.map((it, i) => (
            <li key={it.id}>
              <span className={`anx-rank${i < 3 ? ' hot' : ''}`}>{i + 1}</span>
              {it.coverKey ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="anx-thumb" src={`/media/${it.coverKey}`} alt="" loading="lazy" />
              ) : (
                <span className="anx-thumb fallback" aria-hidden="true">
                  <Icon name="file" />
                </span>
              )}
              <div className="grow">
                <a className="anx-top-title" href={`/berita/${it.slug}`} target="_blank" rel="noopener">
                  {it.title}
                </a>
                <div className="anx-top-meta">
                  <span>{it.categoryName}</span>
                  <b>{fmt(it.views)} baca</b>
                </div>
                <div className="anx-bar" aria-hidden="true">
                  <i style={{ width: `${max > 0 ? Math.max(4, (it.views / max) * 100) : 0}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function MiniArea({ values }: { values: number[] }) {
  const w = 300;
  const h = 84;
  const pad = 8;
  const max = Math.max(...values, 1);
  const n = values.length;
  const pts = values.map((v, i) => {
    const x = n <= 1 ? w / 2 : (i / (n - 1)) * w;
    const y = h - pad - (v / max) * (h - pad * 2);
    return [x, y] as const;
  });
  if (!pts.length) return null;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="anx-miniarea" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="anxReadFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a3e635" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#4ade80" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#anxReadFill)" />
      <path d={line} fill="none" stroke="#86efac" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Rata-rata waktu membaca + durasi tertinggi. */
export function ReadTimeCard({ data, period }: { data: ReadTime | null; period: number }) {
  const has = Boolean(data && data.sessions > 0 && data.avgSeconds > 0);
  const deltaPct = data && data.prevAvgSeconds > 0 ? ((data.avgSeconds - data.prevAvgSeconds) / data.prevAvgSeconds) * 100 : null;
  const up = deltaPct !== null && deltaPct >= 0;

  return (
    <section className="anx-card anx-readtime">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="clock" />
          Rata-rata Waktu Membaca
        </h2>
        {has && data && (
          <span className="anx-chip">
            <Icon name="star" />
            Durasi tertinggi {formatDuration(data.maxSeconds)}
          </span>
        )}
      </div>
      {has && data ? (
        <div className="anx-read-body">
          <div className="anx-read-num">
            <b>{formatDuration(data.avgSeconds)}</b>
            {deltaPct !== null ? (
              <small className={up ? 'anx-up' : 'anx-down'}>
                {up ? '▲' : '▼'} {Math.abs(deltaPct).toFixed(1).replace('.', ',')}% vs periode lalu
              </small>
            ) : (
              <small>Dari {fmt(data.sessions)} sesi baca</small>
            )}
          </div>
          <MiniArea values={data.daily} />
        </div>
      ) : (
        <Empty>
          Belum ada data waktu baca. Angka mulai terkumpul setelah pembaca membuka artikel dan fitur analisis aktif.
        </Empty>
      )}
      <p className="anx-note">Waktu baca dihitung saat tab artikel terlihat, untuk {period} hari terakhir.</p>
    </section>
  );
}

/** Perangkat pembaca dari detak 24 jam terakhir. */
export function DeviceCard({ items }: { items: DeviceSlice[] }) {
  const total = items.reduce((a, b) => a + b.total, 0);
  return (
    <section className="anx-card anx-device">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="monitor" />
          Perangkat Pembaca
        </h2>
        <span className="anx-chip">24 Jam</span>
      </div>
      {items.length === 0 || total <= 0 ? (
        <Empty>Belum ada data perangkat. Angka terkumpul dari pembaca yang membuka situs.</Empty>
      ) : (
        <div className="anx-split">
          <Donut
            slices={items.map((it) => ({ label: it.name, value: it.total, color: it.color }))}
            centerTop={compact(total)}
            centerBottom="Pembaca"
            label="Perangkat yang dipakai pembaca 24 jam terakhir"
          />
          <ul className="anx-legend">
            {items.map((it) => {
              const pct = total > 0 ? (it.total / total) * 100 : 0;
              return (
                <li key={it.name}>
                  <span className="anx-dot" style={{ background: it.color }} aria-hidden="true" />
                  <div className="grow">
                    <b>{it.name}</b>
                    <small>{fmt(it.total)} pembaca</small>
                  </div>
                  <em>{pct.toFixed(1).replace('.', ',')}%</em>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="anx-note">Catatan: data gender dan usia tidak dikumpulkan karena pengunjung tidak wajib mendaftar.</p>
    </section>
  );
}
