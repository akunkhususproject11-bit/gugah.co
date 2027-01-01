import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRows } from '@/lib/supabase';
import type { Page } from '@/lib/types';
import { getCurrentUser } from '@/lib/auth';
import { isMasterAdmin } from '@/lib/rbac';
import { formatTanggalWaktu } from '@/lib/format';
import { simpanHalaman } from '@/app/admin/actions';
import { AdmHero } from '@/components/admin/AdmHero';
import { AdminFlash } from '@/components/admin/AdminFlash';

export const metadata: Metadata = { title: 'Halaman Statis' };

type Props = { searchParams: Promise<{ pesan?: string; tipe?: string }> };

export default async function AdminHalamanPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/masuk');
  if (!isMasterAdmin(user.role)) redirect('/admin');
  const sp = await searchParams;
  const pages = await getRows<Page>('pages', { order: 'slug.asc' });

  return (
    <>
      <AdmHero
        icon="page"
        title="Halaman Statis"
        subtitle="Tentang Kami, Redaksi, Pedoman Media Siber, Kebijakan Privasi, Disclaimer, Pasang Iklan, Kontak. Isi berupa HTML sederhana (paragraf, tautan, daftar)."
      />
      <AdminFlash pesan={sp.pesan} tipe={sp.tipe} />

      {pages.map((p) => (
        <div className="adm-card" key={p.slug}>
          <h2>
            {p.title} <span className="adm-muted" style={{ fontWeight: 400 }}>· /{p.slug}</span>
          </h2>
          <form action={simpanHalaman}>
            <input type="hidden" name="slug" value={p.slug} />
            <div className="adm-field">
              <label htmlFor={`title-${p.slug}`}>Judul halaman</label>
              <input id={`title-${p.slug}`} name="title" className="adm-input" defaultValue={p.title} maxLength={150} required />
            </div>
            <div className="adm-field">
              <label htmlFor={`body-${p.slug}`}>Isi (HTML)</label>
              <textarea id={`body-${p.slug}`} name="body" className="adm-textarea" style={{ minHeight: 150, fontFamily: 'Consolas, monospace', fontSize: 13 }} defaultValue={p.body} required />
              <small>Diperbarui {formatTanggalWaktu(p.updatedAt)} · tampil di /{p.slug}</small>
            </div>
            <button className="adm-btn" type="submit">
              Simpan Halaman
            </button>
          </form>
        </div>
      ))}
    </>
  );
}
