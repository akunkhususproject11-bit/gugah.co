'use client';

import { useEffect, useState } from 'react';
import { AdminPopup, type AdminNotice } from './AdminPopup';

/** Menampilkan pesan dari redirect server action (?pesan=...&tipe=...) sebagai pop up. */
export function AdminFlash({ pesan, tipe }: { pesan?: string; tipe?: string }) {
  const [notice, setNotice] = useState<AdminNotice | null>(() =>
    pesan ? { type: tipe === 'err' ? 'err' : 'ok', message: pesan } : null,
  );

  // Bersihkan parameter URL agar pesan tidak muncul lagi saat halaman dimuat ulang.
  useEffect(() => {
    if (!pesan) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('pesan');
    url.searchParams.delete('tipe');
    window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
  }, [pesan]);

  return <AdminPopup notice={notice} onClose={() => setNotice(null)} />;
}
