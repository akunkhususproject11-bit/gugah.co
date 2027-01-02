import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { isMasterAdmin } from '@/lib/rbac';
import { getAnalytics } from '@/lib/analytics';
import { formatTanggal } from '@/lib/format';
import { AdmHero } from '@/components/admin/AdmHero';
import { Icon } from '@/components/admin/Icon';
import { AnalyticsLive } from '@/components/admin/AnalyticsLive';
import { LiveArticlesCard } from '@/components/admin/LiveArticlesCard';
import { CategoryBreakdown, DeviceCard, ReadTimeCard, TopArticlesCard, TrendCard } from '@/components/admin/AnalyticsCharts';

export const metadata: Metadata = { title: 'Analisis' };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function AdminAnalisisPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isMasterAdmin(user.role)) redirect('/admin');

  const sp = await searchParams;
  const period = sp.periode === '30' ? 30 : 7;
  const data = await getAnalytics(period);
  const range = `${formatTanggal(new Date(data.from + 'T00:00:00Z'))} – ${formatTanggal(new Date(data.to + 'T00:00:00Z'))}`;

  return (
    <>
      <AdmHero
        icon="chart"
        title="Analisis Pembaca Berita"
        subtitle="Pantau perilaku dan minat pembaca secara real-time. Halaman ini hanya untuk Master Admin."
        badge={
          <>
            <i className="adm-hero-dot" />
            Master Admin
          </>
        }
      />

      <div className="anx">
        <div className="anx-toolbar">
          <div className="anx-toolbar-info">
            <span className="anx-live">
              <i aria-hidden="true" />
              Real-Time
            </span>
            <span className="anx-range">
              Periode {period} hari · {range}
            </span>
          </div>
          <nav className="anx-period" aria-label="Pilih periode analisis">
            {[7, 30].map((n) => (
              <a key={n} href={`/admin/analisis?periode=${n}`} className={n === period ? 'on' : undefined}>
                {n} Hari
              </a>
            ))}
          </nav>
        </div>

        {(!data.liveReady || data.readTime === null) && (
          <div className="anx-setup">
            <Icon name="info" />
            <div>
              <b>Sebagian data belum aktif</b>
              {!data.liveReady && (
                <p>
                  Hitungan pembaca aktif butuh tabel realtime. Jalankan <code>supabase-live-readers.sql</code> di Supabase
                  SQL Editor.
                </p>
              )}
              {data.readTime === null && (
                <p>
                  Waktu baca dan perangkat butuh pembaruan analisis. Jalankan <code>supabase-analytics.sql</code> di Supabase
                  SQL Editor.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="anx-grid">
          <div className="anx-area-activity">
            <AnalyticsLive
              initialOnline={data.online}
              initialToday={data.today}
              initialYesterday={data.yesterday}
              spark={data.spark}
              sparkLabels={data.sparkLabels}
              liveReady={data.liveReady}
            />
          </div>
          <div className="anx-area-classify">
            <CategoryBreakdown items={data.categories} total={data.periodTotal} />
          </div>
          <div className="anx-area-trend">
            <TrendCard dates={data.trendDates} series={data.trend} />
          </div>
          <div className="anx-area-top">
            <TopArticlesCard items={data.topArticles} />
          </div>
          <div className="anx-area-read">
            <ReadTimeCard data={data.readTime} period={period} />
          </div>
          <div className="anx-area-device">
            <DeviceCard items={data.devices} />
          </div>
          <div className="anx-area-live">
            <LiveArticlesCard initial={data.liveArticles} liveReady={data.liveReady} />
          </div>
        </div>
      </div>
    </>
  );
}
