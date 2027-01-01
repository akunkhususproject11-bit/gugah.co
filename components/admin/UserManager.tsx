'use client';

import { useState, type FormEvent } from 'react';
import type { Role } from '@/lib/types';
import { ROLE_LABEL } from '@/lib/rbac';
import { AdminPopup, type AdminNotice } from './AdminPopup';

export type UserItem = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  articles: number;
};

const ROLES: Role[] = ['master_admin', 'editor', 'penulis', 'kontributor'];

export function UserManager({ initial, currentUserId }: { initial: UserItem[]; currentUserId: string }) {
  const [users, setUsers] = useState<UserItem[]>(initial);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('penulis');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<AdminNotice | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');

  const req = async (method: string, url: string, data?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: data ? { 'Content-Type': 'application/json' } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, data: json };
  };

  const tambah = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const { ok, data } = await req('POST', '/api/admin/users', { name, email, password, role });
      if (!ok) {
        setMsg({ type: 'err', title: 'Gagal membuat akun', message: data.error || 'Gagal membuat akun.' });
        return;
      }
      setUsers((prev) => [...prev, { ...data.user, articles: 0 }]);
      setName('');
      setEmail('');
      setPassword('');
      setRole('penulis');
      setMsg({ type: 'ok', title: 'Akun dibuat', message: `Akun ${data.user.email} berhasil dibuat.` });
    } finally {
      setBusy(false);
    }
  };

  const ubah = async (id: string, patch: Record<string, unknown>, sukses: string, judul = 'Akun diperbarui') => {
    setMsg(null);
    setBusy(true);
    try {
      const { ok, data } = await req('PATCH', `/api/admin/users/${id}`, patch);
      if (!ok) {
        setMsg({ type: 'err', title: 'Gagal memperbarui akun', message: data.error || 'Gagal memperbarui akun.' });
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...data.user } : u)));
      setMsg({ type: 'ok', title: judul, message: sukses });
    } finally {
      setBusy(false);
    }
  };

  const mulaiEdit = (u: UserItem) => {
    setEditing(u.id);
    setEditName(u.name);
    setEditEmail(u.email);
    setMsg(null);
  };
  const batalEdit = () => {
    setEditing(null);
    setEditName('');
    setEditEmail('');
  };
  const simpanEdit = async (u: UserItem) => {
    if (editName.trim().length < 2) {
      setMsg({ type: 'err', title: 'Nama terlalu pendek', message: 'Nama minimal 2 karakter.' });
      return;
    }
    await ubah(u.id, { name: editName.trim(), email: editEmail.trim() }, `Data akun ${editEmail.trim()} diperbarui.`, 'Akun diperbarui');
    batalEdit();
  };

  const resetSandi = (u: UserItem) => {
    const baru = window.prompt(`Kata sandi baru untuk ${u.email} (minimal 8 karakter):`);
    if (!baru) return;
    if (baru.length < 8) {
      setMsg({ type: 'err', title: 'Kata sandi terlalu pendek', message: 'Kata sandi minimal 8 karakter.' });
      return;
    }
    ubah(u.id, { password: baru }, `Kata sandi ${u.email} diperbarui. Semua sesi lama dicabut.`, 'Kata sandi diperbarui');
  };

  const hapus = async (u: UserItem) => {
    if (!window.confirm(`Hapus permanen akun ${u.email}?`)) return;
    setMsg(null);
    setBusy(true);
    try {
      const { ok, data } = await req('DELETE', `/api/admin/users/${u.id}`);
      if (!ok) {
        setMsg({ type: 'err', title: 'Gagal menghapus akun', message: data.error || 'Gagal menghapus akun.' });
        return;
      }
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      setMsg({ type: 'ok', title: 'Akun dihapus', message: `Akun ${u.email} sudah dihapus.` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AdminPopup notice={msg} onClose={() => setMsg(null)} />

      <div className="adm-card">
        <h2>Tambah pengguna</h2>
        <p className="adm-muted" style={{ marginTop: 0 }}>
          Akun kontributor dan penulis dibuat di sini oleh Master Admin (tidak ada pendaftaran mandiri). Kontributor bisa masuk
          dengan Google atau kata sandi. Master Admin & Editor wajib mengatur 2FA saat login pertama.
        </p>
        <form onSubmit={tambah}>
          <div className="adm-row">
            <div className="adm-field">
              <label htmlFor="u-name">Nama</label>
              <input id="u-name" className="adm-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="adm-field">
              <label htmlFor="u-email">Email</label>
              <input id="u-email" className="adm-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="adm-field">
              <label htmlFor="u-pass">Kata sandi (min. 8)</label>
              <input id="u-pass" className="adm-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>
            <div className="adm-field">
              <label htmlFor="u-role">Peran</label>
              <select id="u-role" className="adm-select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </div>
            <button className="adm-btn" type="submit" disabled={busy}>
              Buat akun
            </button>
          </div>
        </form>
      </div>

      <div className="adm-card">
        <h2>Daftar pengguna ({users.length})</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Artikel</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    {editing === u.id ? (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <input className="adm-input" value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="Nama" />
                        <input className="adm-input" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} aria-label="Email" />
                      </div>
                    ) : (
                      <>
                        <div className="ttl">{u.name}</div>
                        <div className="num">{u.email}</div>
                      </>
                    )}
                  </td>
                  <td>
                    <select
                      className="adm-select"
                      style={{ minWidth: 140 }}
                      value={u.role}
                      disabled={busy}
                      onChange={(e) => ubah(u.id, { role: e.target.value }, `Peran ${u.email} diubah.`, 'Peran diubah')}
                      aria-label={`Peran ${u.name}`}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className={`adm-badge ${u.isActive ? 'st-published' : 'st-archived'}`}>{u.isActive ? 'Aktif' : 'Nonaktif'}</span>
                    <div style={{ marginTop: 6 }}>
                      <button
                        className="adm-btn ghost sm"
                        type="button"
                        disabled={busy}
                        onClick={() => ubah(u.id, { isActive: !u.isActive }, `Akun ${u.email} ${!u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, !u.isActive ? 'Akun diaktifkan' : 'Akun dinonaktifkan')}
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </td>
                  <td>{u.articles}</td>
                  <td>
                    <div className="adm-actions" style={{ marginTop: 0 }}>
                      {editing === u.id ? (
                        <>
                          <button className="adm-btn sm" type="button" disabled={busy} onClick={() => simpanEdit(u)}>
                            Simpan
                          </button>
                          <button className="adm-btn ghost sm" type="button" disabled={busy} onClick={batalEdit}>
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="adm-btn soft sm" type="button" disabled={busy} onClick={() => mulaiEdit(u)}>
                            Edit
                          </button>
                          <button className="adm-btn soft sm" type="button" disabled={busy} onClick={() => resetSandi(u)}>
                            Reset sandi
                          </button>
                          {u.id !== currentUserId && (
                            <button className="adm-btn danger sm" type="button" disabled={busy} onClick={() => hapus(u)}>
                              Hapus
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
