'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export type NavCategory = {
  id: string;
  name: string;
  slug: string;
  children: { id: string; name: string; slug: string }[];
};

/** Menu kategori + dropdown (klik untuk layar sentuh, hover untuk desktop). */
export function SiteNav({ categories }: { categories: NavCategory[] }) {
  const pathname = usePathname() || '/';
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const drops = Array.from(nav.querySelectorAll<HTMLElement>('.has-drop'));
    const cleanups: (() => void)[] = [];
    drops.forEach((d) => {
      const btn = d.querySelector<HTMLButtonElement>('button');
      const drop = d.querySelector<HTMLElement>('.drop');
      if (!btn || !drop) return;
      const onBtn = () => {
        d.classList.remove('shut');
        d.classList.toggle('open');
      };
      const onDropClick = () => d.classList.add('shut');
      const onLeave = () => d.classList.remove('shut');
      const onDoc = (e: MouseEvent) => {
        if (!d.contains(e.target as Node)) d.classList.remove('open');
      };
      btn.addEventListener('click', onBtn);
      drop.addEventListener('click', onDropClick);
      d.addEventListener('mouseleave', onLeave);
      document.addEventListener('click', onDoc);
      cleanups.push(() => {
        btn.removeEventListener('click', onBtn);
        drop.removeEventListener('click', onDropClick);
        d.removeEventListener('mouseleave', onLeave);
        document.removeEventListener('click', onDoc);
      });
    });
    return () => cleanups.forEach((c) => c());
  }, []);

  const bukanUtama = ['opini', 'video', 'daerah'];
  const utama = categories.filter((c) => !bukanUtama.includes(c.slug));
  const daerah = categories.find((c) => c.slug === 'daerah');
  const opini = categories.find((c) => c.slug === 'opini');
  const video = categories.find((c) => c.slug === 'video');

  // Urutan menu mengikuti prototipe: Beranda, Nasional, Daerah, Politik, Hukum,
  // Pendidikan, Sport, Ekbis, Hiburan, Teknologi, Gaya Hidup, Lainnya, Indeks.
  const sebelumDaerah = utama.filter((c) => ['nasional'].includes(c.slug));
  const setelahDaerah = utama.filter((c) => ['nasional'].includes(c.slug) === false);

  const cls = (href: string) => (pathname === href ? 'current' : undefined);

  return (
    <nav className="nav" ref={ref}>
      <a className={`active${pathname !== '/' ? ' off' : ''}`} href="/">
        <svg>
          <use href="#i-home" />
        </svg>
        Beranda
      </a>
      {sebelumDaerah.map((c) => (
        <a key={c.id} href={`/kategori/${c.slug}`} className={cls(`/kategori/${c.slug}`)}>
          {c.name}
        </a>
      ))}
      <div className="has-drop">
        <button type="button">
          Daerah
          <svg>
            <use href="#i-down" />
          </svg>
        </button>
        <div className="drop">
          {(daerah?.children.length ? daerah.children : [{ id: 'daerah', name: 'Daerah', slug: 'daerah' }]).map((ch) => (
            <a key={ch.id} href={`/kategori/${ch.slug}`} className={cls(`/kategori/${ch.slug}`)}>
              {ch.name}
            </a>
          ))}
        </div>
      </div>
      {setelahDaerah.map((c) => (
        <a key={c.id} href={`/kategori/${c.slug}`} className={cls(`/kategori/${c.slug}`)}>
          {c.name}
        </a>
      ))}
      <div className="has-drop">
        <button type="button">
          Lainnya
          <svg>
            <use href="#i-down" />
          </svg>
        </button>
        <div className="drop">
          {opini && (
            <a href="/kategori/opini" className={cls('/kategori/opini')}>
              Opini
            </a>
          )}
          {video && (
            <a href="/kategori/video" className={cls('/kategori/video')}>
              Video
            </a>
          )}
          <a href="/galeri" className={cls('/galeri')}>
            Galeri Foto
          </a>
        </div>
      </div>
      <a className={`indeks${cls('/indeks') ? ' current' : ''}`} href="/indeks">
        <svg>
          <use href="#i-trend" />
        </svg>
        Indeks
      </a>
    </nav>
  );
}
