'use client';

import { useState, type ReactNode } from 'react';
type Role = 'master_admin' | 'editor' | 'penulis' | 'kontributor';
import { ROLE_LABEL } from '@/lib/rbac';
import { Sidebar } from './Sidebar';
import { Icon } from './Icon';

type Props = {
  user: { name: string; email: string; role: Role };
  reviewCount: number;
  children: ReactNode;
};

export function AdminShell({ user, reviewCount, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="adm">
      <Sidebar user={user} open={open} />
      {open && <button className="adm-scrim" type="button" aria-label="Tutup menu" onClick={() => setOpen(false)} />}
      <div className="adm-main">
        <header className="adm-top">
          <div className="adm-top-left">
            <button className="adm-burger" type="button" aria-label="Buka menu" onClick={() => setOpen((v) => !v)}>
              <Icon name="menu" />
            </button>
            <b>CMS GUGAH.CO</b>
          </div>
          <div className="adm-top-right">
            <a className="adm-bell" href={reviewCount > 0 ? '/admin/artikel?status=review' : '/admin/artikel'} aria-label="Artikel menunggu review">
              <Icon name="bell" />
              {reviewCount > 0 && <i>{reviewCount > 99 ? '99+' : reviewCount}</i>}
            </a>
            <div className="adm-top-user">
              <span className="adm-avatar sm">
                <Icon name="user" />
              </span>
              <div>
                <b>{user.name}</b>
                <span className="adm-top-role">
                  {ROLE_LABEL[user.role]} <Icon name="down" />
                </span>
              </div>
            </div>
          </div>
        </header>
        <main className="adm-content">{children}</main>
      </div>
    </div>
  );
}
