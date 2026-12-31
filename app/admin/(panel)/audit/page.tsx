import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows } from '@/lib/supabase';
import type { AuditLog } from '@/lib/types';
import { getCurrentUser } from '@/lib/auth';
import { isMasterAdmin } from '@/lib/rbac';
import { formatTanggalWaktu } from '@/lib/format';
import { AdmHero } from '@/components/admin/AdmHero';

export const metadata: Metadata = { title: 'Audit Log' };

export default async function AdminAuditPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isMasterAdmin(user.role)) redirect('/admin');
  const logs = await getRows<AuditLog & { user: { name: string; email: string } | null }>('audit_logs', {
    order: 'created_at.desc',
    limit: 150,
    select: '*,user:users!audit_logs_user_id_fkey(name,email)',
  });

  return (
    <>
      <AdmHero
        icon="shield"
        title="Audit Log"
        subtitle="Catatan aktivitas CMS terakhir (150 entri). Hanya dapat dilihat Master Admin."
      />
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Aksi</th>
                <th>Entitas</th>
                <th>ID Entitas</th>
                <th>IP</th>
                <th>Lokasi</th>
                <th>Perangkat</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && (
                <tr>
                  <td colSpan={8} className="adm-muted">
                    Belum ada aktivitas tercatat.
                  </td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatTanggalWaktu(l.createdAt)}</td>
                  <td>{l.user ? `${l.user.name} (${l.user.email})` : '-'}</td>
                  <td>
                    <span className="adm-badge st-draft">{l.action}</span>
                  </td>
                  <td>{l.entity}</td>
                  <td className="num" style={{ marginTop: 0 }}>{l.entityId ?? '-'}</td>
                  <td>{l.ip || '-'}</td>
                  <td>{l.location || '-'}</td>
                  <td title={l.userAgent ?? undefined}>{l.device || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
