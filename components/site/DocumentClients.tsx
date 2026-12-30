'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Tombol kembali ke atas. */
export function ToTop() {
  return (
    <button
      id="toTop"
      aria-label="Kembali ke atas"
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      <svg>
        <use href="#i-up" />
      </svg>
    </button>
  );
}

/** Semua elemen ber-atribut data-go menjadi tautan (seperti prototipe memakai hash). */
export function LinkHandler() {
  const router = useRouter();
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const go = target.closest<HTMLElement>('[data-go]');
      if (!go) return;
      const href = go.dataset.go;
      if (href) router.push(href);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [router]);
  return null;
}

/** Pemberitahuan versi baru PWA (service worker menunggu sampai pengguna menekan Muat ulang). */
export function PwaRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let waiting: ServiceWorker | null = null;
    const bar = document.createElement('div');
    bar.className = 'pwa-toast';
    bar.hidden = true;
    bar.innerHTML = '<span>Versi baru GUGAH.CO tersedia.</span><button type="button" data-reload>Muat ulang</button><button type="button" class="x" aria-label="Tutup">×</button>';
    document.body.append(bar);
    const show = () => {
      bar.hidden = false;
    };
    const reloadBtn = bar.querySelector<HTMLButtonElement>('[data-reload]');
    const closeBtn = bar.querySelector<HTMLButtonElement>('.x');
    const onReload = () => {
      waiting?.postMessage({ type: 'SKIP_WAITING' });
    };
    reloadBtn?.addEventListener('click', onReload);
    closeBtn?.addEventListener('click', () => {
      bar.hidden = true;
    });
    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting) {
          waiting = reg.waiting;
          show();
        }
        reg.addEventListener('updatefound', () => {
          const baru = reg.installing;
          if (!baru) return;
          baru.addEventListener('statechange', () => {
            if (baru.state === 'installed' && navigator.serviceWorker.controller) {
              waiting = baru;
              show();
            }
          });
        });
        // Cek pembaruan berkala saat halaman terbuka.
        const t = setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
        return () => clearInterval(t);
      })
      .catch((e) => console.warn('Service worker gagal didaftarkan:', e));

    return () => {
      bar.remove();
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);
  return null;
}
