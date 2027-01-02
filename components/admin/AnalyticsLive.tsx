'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';

type Props = {
  initialOnline: number | null;
  initialToday: number;
  initialYesterday: number;
  spark: number[];
  sparkLabels: string[];
  liveReady: boolean;
};

type Snapshot = { online: number | null; today: number; yesterday: number };

const fmt = (n: number) => new Intl.NumberFormat('id-ID').format(n);

function sparkPaths(values: number[]) {
  const w = 600;
  const h = 78;
  const pad = 8;
  const max = Math.max(...values, 1);
  const n = values.length;
  const pts = values.map((v, i) => {
    const x = n <= 1 ? w / 2 : (i / (n - 1)) * w;
    const y = h - pad - (v / max) * (h - pad * 2);
    return [x, y] as const;
  });
  if (!pts.length) return { line: '', area: '' };
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;
  return { line, area };
}

/** Kartu "Aktivitas Pembaca Saat Ini" yang memperbarui angka tiap 20 detik. */
export function AnalyticsLive({ initialOnline, initialToday, initialYesterday, spark, sparkLabels, liveReady }: Props) {
  const [snap, setSnap] = useState<Snapshot>({
    online: initialOnline,
    today: initialToday,
    yesterday: initialYesterday,
  });

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/admin/analytics/live', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as Partial<Snapshot>;
        if (stopped || !data) return;
        setSnap({
          online: typeof data.online === 'number' ? data.online : data.online === null ? null : snap.online,
          today: typeof data.today === 'number' ? data.today : snap.today,
          yesterday: typeof data.yesterday === 'number' ? data.yesterday : snap.yesterday,
        });
      } catch {
        /* coba lagi di putaran berikutnya */
      }
    };
    const timer = window.setInterval(load, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deltaPct = snap.yesterday > 0 ? ((snap.today - snap.yesterday) / snap.yesterday) * 100 : null;
  const up = deltaPct !== null && deltaPct >= 0;
  const { line, area } = sparkPaths(spark);

  return (
    <section className="anx-card anx-activity">
      <div className="anx-card-head">
        <h2 className="anx-card-title">
          <Icon name="chart" />
          Aktivitas Pembaca Saat Ini
        </h2>
        <span className="anx-live">
          <i aria-hidden="true" />
          LIVE
        </span>
      </div>

      <div className="anx-activity-grid">
        <div className="anx-metric">
          <span className="anx-metric-ico">
            <Icon name="users" />
          </span>
          <div>
            <b>{snap.online === null ? '—' : fmt(snap.online)}</b>
            <span>Pembaca Aktif</span>
            <small>{liveReady ? 'online sekarang di situs' : 'data realtime belum aktif'}</small>
          </div>
        </div>
        <span className="anx-sep" aria-hidden="true" />
        <div className="anx-metric">
          <span className="anx-metric-ico alt">
            <Icon name="eye" />
          </span>
          <div>
            <b>{fmt(snap.today)}</b>
            <span>Artikel Dibaca (Hari Ini)</span>
            {deltaPct !== null ? (
              <small className={up ? 'anx-up' : 'anx-down'}>
                {up ? '▲' : '▼'} {Math.abs(deltaPct).toFixed(1).replace('.', ',')}% vs kemarin
              </small>
            ) : (
              <small>{snap.today > 0 ? 'Baru ada pembaca hari ini' : 'Belum ada baca hari ini'}</small>
            )}
          </div>
        </div>
      </div>

      <div className="anx-spark-wrap" aria-hidden="true">
        <svg viewBox="0 0 600 78" preserveAspectRatio="none">
          <defs>
            <linearGradient id="anxSparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ade80" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#4ade80" stopOpacity="0" />
            </linearGradient>
          </defs>
          {area && <path d={area} fill="url(#anxSparkFill)" />}
          {line && <path d={line} fill="none" stroke="#6ee7a0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        <div className="anx-spark-labels">
          {sparkLabels.map((l, i) => (
            <span key={`${l}-${i}`}>{l}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
