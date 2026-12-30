import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows, type Cond } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth';
import { isEditor, STATUS_LABEL } from '@/lib/rbac';
import { formatTanggalWaktu } from '@/lib/format';
import { AdmHero } from '@/components/admin/AdmHero';
import { Icon, type IconName } from '@/components/admin/Icon';

export const metadata: Metadata = { title: 'Dasbor' };

const STATUS_CARDS: { key: string; label: string; hint: string; icon: IconName; color: string }[] = [
  { key: 'draft', label: 'Draf', hint: 'Masih disusun', icon: 'edit', color: 'c-teal' },
  { key: 'review', label: 'Review', hint: 'Menunggu editor', icon: 'star', color: 'c-orange' },
  { key: 'scheduled', label: 'Terjadwal', hint: 'Akan terbit', icon: 'clock', color: 'c-purple' },
  { key: 'published', label: 'Terbit', hint: 'Tayang di situs', icon: 'upload', color: 'c-blue' },
];

const SPARK: Record<string, string> = {
  total: '0,16 12,13 24,15 36,8 48,11 60,4',
  draft: '0,18 12,16 24,14 36,15 48,10 60,12',
  review: '0,16 12,17 24,12 36,14 48,9 60,11',
  scheduled: '0,15 12,11 24,13 36,7 48,10 60,4',
  published: '0,17 12,13 24,15 36,12 48,8 60,10',
};

export default async function AdminDashboard() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  const editor = isEditor(user.role);
  const scope: Cond[] = editor ? [] : [['author_id', `eq.${user.id}`]];

  const [statusRows, recent] = await Promise.all([
    getRows<{ status: string }>('articles', { select: 'status', conds: scope }),
    getRows<{
      id: string;
      title: string;
      status: 'draft' | 'review' | 'scheduled' | 'published' | 'archived';
      updatedAt: Date;
      author: { name: string };
      cover: { key: string } | null;
    }>('articles', {
      conds: scope,
      order: 'updated_at.desc',
      limit: 5,
      select: 'id,title,status,updated_at,author:users!articles_author_id_fkey(name),cover:media!articles_cover_media_id_fkey(key)',
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const g of statusRows) counts[g.status] = (counts[g.status] ?? 0) + 1;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const reviewCount = counts.review ?? 0;

  const quick = editor
    ? [
        { href: '/admin/artikel?status=review', icon: 'check-file' as IconName, title: `Review Artikel (${reviewCount})`, sub: 'Periksa artikel baru' },
        { href: '/admin/penempatan', icon: 'edit' as IconName, title: 'Atur Penempatan', sub: 'Kelola posisi konten' },
        { href: '/admin/artikel', icon: 'chart' as IconName, title: 'Lihat Statistik', sub: 'Pantau aktivitas' },
      ]
    : [
        { href: '/admin/artikel/baru', icon: 'edit' as IconName, title: 'Tulis Artikel', sub: 'Buat draf berita baru' },
        { href: '/admin/artikel', icon: 'file' as IconName, title: 'Artikel Saya', sub: 'Lihat semua draf Anda' },
        { href: '/admin/media', icon: 'image' as IconName, title: 'Media Saya', sub: 'Kelola foto unggahan' },
      ];

  return (
    <>
      <AdmHero
        title={`${user.name}.`}
        subtitle={
          editor
            ? 'Anda dapat mengelola seluruh artikel dan penempatan dengan mudah.'
            : 'Anda dapat menulis draf dan mengajukan review dengan mudah.'
        }
        badge={
          <>
            <i className="adm-hero-dot" />
            Selamat datang,
          </>
        }
      />

      <div className="adm-stats">
        <div className="adm-stat">
          <span className="adm-stat-ico c-green">
            <Icon name="file" />
          </span>
          <div className="adm-stat-num">
            <b>{total}</b>
            <span>{editor ? 'Total Artikel' : 'Artikel Anda'}</span>
          </div>
          <div className="adm-stat-side">
            <small>Semua status</small>
            <svg className="adm-spark" viewBox="0 0 60 22" aria-hidden="true">
              <polyline points={SPARK.total} />
            </svg>
          </div>
        </div>
        {STATUS_CARDS.map((s) => (
          <div className="adm-stat" key={s.key}>
            <span className={`adm-stat-ico ${s.color}`}>
              <Icon name={s.icon} />
            </span>
            <div className="adm-stat-num">
              <b>{counts[s.key] ?? 0}</b>
              <span>{s.label}</span>
            </div>
            <div className="adm-stat-side">
              <small>{s.hint}</small>
              <svg className="adm-spark" viewBox="0 0 60 22" aria-hidden="true">
                <polyline points={SPARK[s.key]} />
              </svg>
            </div>
          </div>
        ))}
      </div>

      <div className="adm-dash-grid">
        <section className="adm-card adm-quick-card">
          <div className="adm-card-head">
            <h2>
              <Icon name="bolt" className="adm-head-bolt" />
              Aksi Cepat
            </h2>
            <a className="adm-link-more" href="/admin/artikel">
              Kelola konten dengan cepat <Icon name="arrow-right" />
            </a>
          </div>
          <div className="adm-quick-grid">
            {quick.map((q) => (
              <a className="adm-quick" href={q.href} key={q.href}>
                <span className="adm-quick-ico">
                  <Icon name={q.icon} />
                </span>
                <b>{q.title}</b>
                <small>{q.sub}</small>
                <span className="adm-quick-go">
                  <Icon name="arrow-right" />
                </span>
              </a>
            ))}
          </div>
          <div className="adm-info">
            <Icon name="info" />
            <span>
              Alur artikel: draf → review → terjadwal/terbit → diarsipkan. Koreksi artikel terbit tercatat di riwayat revisi.
            </span>
          </div>
        </section>

        <section className="adm-card">
          <div className="adm-card-head">
            <h2>
              <span className="adm-head-ico">
                <Icon name="file" />
              </span>
              Artikel Terbaru Diperbarui
            </h2>
            <a className="adm-link-more" href="/admin/artikel">
              Lihat Semua <Icon name="arrow-right" />
            </a>
          </div>
          <div className="adm-recent">
            {recent.length === 0 && <p className="adm-muted">Belum ada artikel.</p>}
            {recent.map((a) => (
              <a className="adm-recent-item" key={a.id} href={`/admin/artikel/${a.id}`}>
                {a.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="adm-recent-thumb" src={`/media/${a.cover.key}`} alt="" loading="lazy" />
                ) : (
                  <span className="adm-recent-thumb fallback">
                    <Icon name="file" />
                  </span>
                )}
                <div className="grow">
                  <div className="t">{a.title}</div>
                  <div className="s">
                    {a.author.name} • {formatTanggalWaktu(a.updatedAt)}
                  </div>
                </div>
                <span className={`adm-badge st-${a.status}`}>{STATUS_LABEL[a.status]}</span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
