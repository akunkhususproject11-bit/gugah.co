'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
type Role = 'master_admin' | 'editor' | 'penulis' | 'kontributor';
import { isEditor, isMasterAdmin, ROLE_LABEL } from '@/lib/rbac';
import { Icon, type IconName } from './Icon';

type Menu = { href: string; label: string; icon: IconName; show: boolean };

export function Sidebar({ user, open = false }: { user: { name: string; email: string; role: Role }; open?: boolean }) {
  const pathname = usePathname() || '/admin';
  const [keluar, setKeluar] = useState(false);

  const menu: Menu[] = [
    { href: '/admin', label: 'Dasbor', icon: 'home', show: true },
    { href: '/admin/artikel', label: 'Artikel', icon: 'file', show: true },
    { href: '/admin/media', label: 'Media Library', icon: 'image', show: true },
    { href: '/admin/penempatan', label: 'Penempatan', icon: 'grid', show: isEditor(user.role) },
    { href: '/admin/kategori', label: 'Kategori & Tag', icon: 'tag', show: isEditor(user.role) },
    { href: '/admin/pengguna', label: 'Pengguna', icon: 'users', show: isMasterAdmin(user.role) },
    { href: '/admin/halaman', label: 'Halaman Statis', icon: 'page', show: isMasterAdmin(user.role) },
    { href: '/admin/audit', label: 'Audit Log', icon: 'shield', show: isMasterAdmin(user.role) },
  ];

  const logout = async () => {
    setKeluar(true);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/admin/masuk';
    }
  };

  return (
    <aside className={`adm-side${open ? ' open' : ''}`}>
      <a className="adm-brand" href="/admin">
        <svg className="adm-brand-mark" viewBox="0 0 66 68" aria-hidden="true">
          <path fill="#5fd37e" d="M1 1 65 33 14 66V46l24-13L1 18z" />
          <path fill="#b4f0c0" d="M1 20l33 13L1 52z" />
        </svg>
        <span className="adm-brand-text">
          <b>
            GUGAH<span>.CMS</span>
          </b>
          <small>Purwakarta Lebih Digital</small>
        </span>
      </a>

      <div className="adm-nav-label">Ruang Kerja</div>
      <nav className="adm-nav" aria-label="Menu CMS">
        {menu
          .filter((m) => m.show)
          .map((m) => {
            const on = m.href === '/admin' ? pathname === '/admin' : pathname === m.href || pathname.startsWith(m.href + '/');
            return (
              <a key={m.href} href={m.href} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined}>
                <Icon name={m.icon} />
                <span>{m.label}</span>
              </a>
            );
          })}
      </nav>

      <div className="adm-side-deco" aria-hidden="true">
        <svg viewBox="0 0 250 300" preserveAspectRatio="none">
          <path
            fill="rgba(0,0,0,.22)"
            d="M18 222V166h16v-14h8v14h10v-34l12-12 12 12v34h9v-22h14v22h12v-40l14-10 14 10v40h10v-18h13v18h12v-26h14v26h12v-16h10v42z"
          />
          <path fill="rgba(95,211,126,.22)" d="M0 214c46-26 92-30 142-8 40 18 76 20 108-2v96H0z" />
          <path fill="rgba(95,211,126,.34)" d="M0 250c52-26 108-28 156-4 36 18 68 14 94-8v62H0z" />
          <path fill="rgba(120,222,144,.30)" d="M0 278c58-18 120-10 168 10 30 12 58 8 82-6v18H0z" />
        </svg>
      </div>

      <div className="adm-me">
        <div className="adm-me-user">
          <span className="adm-avatar">
            <Icon name="user" />
          </span>
          <div>
            <b>{user.name}</b>
            <span>{ROLE_LABEL[user.role]}</span>
          </div>
        </div>
        <div className="adm-me-mail">
          <Icon name="mail" />
          <span>{user.email}</span>
        </div>
        <button className="adm-logout" type="button" onClick={logout} disabled={keluar}>
          <Icon name="logout" />
          {keluar ? 'Keluar…' : 'Keluar'}
        </button>
        <a className="adm-situs" href="/" target="_blank" rel="noopener">
          Lihat situs ↗
        </a>
      </div>
    </aside>
  );
}
