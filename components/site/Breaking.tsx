'use client';

import { useEffect, useState } from 'react';

export type BreakingItem = { title: string; slug: string };

/** Breaking news: berputar tiap 5 detik, bisa digeser manual (dari editor, ada masa berlaku). */
export function Breaking({ items }: { items: BreakingItem[] }) {
  const [list, setList] = useState(items);

  useEffect(() => {
    setList(items);
  }, [items]);

  useEffect(() => {
    if (list.length < 2) return;
    const t = setInterval(() => {
      setList((prev) => (prev.length ? [...prev.slice(1), prev[0]] : prev));
    }, 5000);
    return () => clearInterval(t);
  }, [list.length]);

  if (!list.length) return null;

  return (
    <div className="breaking">
      <span className="badge-break">
        <svg>
          <use href="#i-bolt" />
        </svg>
        Breaking News
      </span>
      <div className="ticker">
        <ul id="ticker">
          {list.map((it, i) => (
            <li key={`${it.slug}-${i}`} data-go={`/berita/${it.slug}`}>
              {it.title}
            </li>
          ))}
        </ul>
      </div>
      <button
        className="tk-btn"
        id="tkPrev"
        aria-label="Sebelumnya"
        type="button"
        onClick={() => setList((p) => (p.length ? [p[p.length - 1], ...p.slice(0, -1)] : p))}
      >
        <svg>
          <use href="#i-left" />
        </svg>
      </button>
      <button
        className="tk-btn"
        id="tkNext"
        aria-label="Berikutnya"
        type="button"
        onClick={() => setList((p) => (p.length ? [...p.slice(1), p[0]] : p))}
      >
        <svg>
          <use href="#i-right" />
        </svg>
      </button>
    </div>
  );
}
