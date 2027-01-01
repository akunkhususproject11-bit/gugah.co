'use client';

import { useEffect, useRef } from 'react';

export type AdminNotice = { type: 'ok' | 'err'; title?: string; message: string };

/** Pop up informasi hasil aksi CMS (berhasil / gagal). Pop up sukses menutup sendiri. */
export function AdminPopup({ notice, onClose }: { notice: AdminNotice | null; onClose: () => void }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!notice || notice.type !== 'ok') return;
    const t = window.setTimeout(() => closeRef.current(), 2800);
    return () => window.clearTimeout(t);
  }, [notice]);

  if (!notice) return null;
  const title = notice.title || (notice.type === 'ok' ? 'Berhasil' : 'Gagal');
  return (
    <div
      className="al-pop-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`al-pop admin ${notice.type}`} role="alertdialog" aria-modal="true" aria-live="assertive">
        <button type="button" className="al-pop-x" aria-label="Tutup pemberitahuan" onClick={onClose}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <span className="al-pop-ico" aria-hidden="true">
          {notice.type === 'ok' ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.6 4.6L19 7.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 7.5v6" />
              <circle cx="12" cy="17.2" r="1.1" fill="currentColor" stroke="none" />
              <path d="M10.3 3.9 2.6 17.2A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            </svg>
          )}
        </span>
        <b className="al-pop-title">{title}</b>
        <p className="al-pop-msg">{notice.message}</p>
        {notice.type === 'ok' ? (
          <div className="al-pop-bar" aria-hidden="true">
            <i />
          </div>
        ) : (
          <button type="button" className="al-pop-btn" onClick={onClose} autoFocus>
            Tutup
          </button>
        )}
      </div>
    </div>
  );
}
