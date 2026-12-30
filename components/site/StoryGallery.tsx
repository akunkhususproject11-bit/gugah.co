'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export type StoryItem = { slug: string; title: string; date: string; img: string };
export type StoryData = { name: string; highlight: boolean; items: StoryItem[] };

const DURATION = 5000;

type ViewerState = { open: boolean; si: number; ii: number; paused: boolean; seen: boolean[] };

/**
 * Galeri model story: satu lingkaran per kategori + sorotan Rekomendasi.
 * Progress bar, ketuk kiri/kanan untuk pindah, tahan untuk jeda.
 */
export function StoryGallery({ stories }: { stories: StoryData[] }) {
  const pathname = usePathname();
  const [viewer, setViewer] = useState<ViewerState>(() => ({
    open: false,
    si: 0,
    ii: 0,
    paused: false,
    seen: stories.map(() => false),
  }));

  const storiesRef = useRef(stories);
  storiesRef.current = stories;
  const barsRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const stepRef = useRef<(dir: number) => void>(() => {});
  const holdStart = useRef(0);

  const close = () => setViewer((v) => (v.open ? { ...v, open: false, paused: false } : v));

  const openStory = (i: number) =>
    setViewer((v) => ({ ...v, open: true, si: i, ii: 0, paused: false }));

  const step = (dir: number) => {
    setViewer((v) => {
      const st = storiesRef.current;
      if (!v.open || !st.length) return v;
      let { si, ii, seen } = v;
      ii += dir;
      if (ii >= st[si].items.length) {
        seen = seen.map((s, n) => (n === si ? true : s));
        if (si === st.length - 1) return { ...v, seen, open: false, paused: false };
        si++;
        ii = 0;
      } else if (ii < 0) {
        if (si > 0) {
          si--;
          ii = st[si].items.length - 1;
        } else {
          ii = 0;
        }
      }
      return { ...v, si, ii, seen };
    });
  };
  stepRef.current = step;

  const setPaused = (p: boolean) => setViewer((v) => (v.paused === p ? v : { ...v, paused: p }));

  // Kunci scroll body saat viewer terbuka + reset progres saat item berubah.
  useEffect(() => {
    document.body.style.overflow = viewer.open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [viewer.open]);

  useEffect(() => {
    elapsedRef.current = 0;
    const bars = barsRef.current;
    if (!bars) return;
    const items = bars.children;
    for (let n = 0; n < items.length; n++) {
      const em = items[n].firstElementChild as HTMLElement | null;
      if (em) em.style.width = n < viewer.ii ? '100%' : '0%';
    }
  }, [viewer.open, viewer.si, viewer.ii]);

  // Animasi progress bar item yang sedang tampil.
  useEffect(() => {
    if (!viewer.open) return;
    let raf = 0;
    let last = performance.now();
    let elapsed = elapsedRef.current;
    const loop = (now: number) => {
      if (!viewer.paused) elapsed += now - last;
      last = now;
      elapsedRef.current = elapsed;
      const bar = barsRef.current?.children[viewer.ii]?.firstElementChild as HTMLElement | undefined;
      if (bar) bar.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;
      if (elapsed >= DURATION) {
        stepRef.current(1);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [viewer.open, viewer.paused, viewer.si, viewer.ii]);

  // Keyboard: Esc tutup, panah kiri/kanan pindah, spasi jeda.
  useEffect(() => {
    if (!viewer.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') stepRef.current(-1);
      else if (e.key === 'ArrowRight') stepRef.current(1);
      else if (e.key === ' ') {
        e.preventDefault();
        setViewer((v) => ({ ...v, paused: !v.paused }));
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [viewer.open]);

  // Tutup viewer bila pindah halaman.
  useEffect(() => {
    close();
  }, [pathname]);

  const tapHandlers = (dir: number) => ({
    onPointerDown: () => {
      holdStart.current = Date.now();
      setPaused(true);
    },
    onPointerUp: () => {
      setPaused(false);
      if (Date.now() - holdStart.current < 250) step(dir);
    },
    onPointerCancel: () => setPaused(false),
  });

  const st = stories[viewer.si];
  const item = st?.items[viewer.ii];

  return (
    <>
      <div className="stories">
        {stories.map((s, i) => (
          <button
            key={s.name}
            type="button"
            className={`story${s.highlight ? ' highlight' : ''}${viewer.seen[i] ? ' seen' : ''}`}
            data-story={i}
            onClick={() => openStory(i)}
          >
            <span>
              <img src={s.items[0].img} alt="" loading="lazy" decoding="async" />
            </span>
            {s.name}
          </button>
        ))}
      </div>

      {viewer.open && st && item && (
        <div
          id="viewer"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="st-frame">
            <img className="st-bg" src={item.img} alt="" decoding="async" />
            <img className="st-img" src={item.img} alt="" decoding="async" />
            <div className="st-top">
              <div className="st-bars" ref={barsRef}>
                {st.items.map((_, n) => (
                  <i key={n}>
                    <em style={{ width: n < viewer.ii ? '100%' : '0%' }} />
                  </i>
                ))}
              </div>
              <div className="st-head">
                <b>{st.name}</b>
                <small>{item.date}</small>
                <button
                  className="st-pause"
                  aria-label="Jeda"
                  type="button"
                  onClick={() => setViewer((v) => ({ ...v, paused: !v.paused }))}
                >
                  {viewer.paused ? '▶' : '❚❚'}
                </button>
                <button className="st-close" aria-label="Tutup" type="button" onClick={close}>
                  ×
                </button>
              </div>
            </div>
            <button className="st-tap st-left" aria-label="Sebelumnya" type="button" {...tapHandlers(-1)}></button>
            <button className="st-tap st-right" aria-label="Berikutnya" type="button" {...tapHandlers(1)}></button>
            <div className="st-caption">
              <h3>{item.title}</h3>
              <Link href={`/berita/${item.slug}`} onClick={close}>
                Baca berita
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
