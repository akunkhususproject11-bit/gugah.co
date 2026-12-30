'use client';

import { useEffect } from 'react';

/** Skala desktop: proporsi sama persis dengan desain (lebar 1672px). */
export function FitScale() {
  useEffect(() => {
    let raf = 0;
    const fit = () => {
      raf = 0;
      const page = document.querySelector<HTMLElement>('.page');
      if (!page) return;
      const w = document.documentElement.clientWidth;
      page.style.setProperty('zoom', w >= 1000 ? String(w / 1672) : '1');
    };
    const onResize = () => {
      if (!raf) raf = requestAnimationFrame(fit);
    };
    fit();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
