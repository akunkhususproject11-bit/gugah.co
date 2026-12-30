'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export type Slide = {
  slug: string;
  tag: string;
  title: string;
  desc: string;
  date: string;
  img: string;
};

/** Headline slider: maks. 4 slide, urutan diatur editor lewat penempatan. */
export function HeroSlider({ slides }: { slides: Slide[] }) {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const touchX = useRef<number | null>(null);
  const total = slides.length;

  useEffect(() => {
    if (total < 2) return;
    const t = setInterval(() => setCurrent((c) => (c + 1) % total), 6000);
    return () => clearInterval(t);
  }, [total, current]);

  if (!total) return null;
  const s = slides[current] ?? slides[0];
  const href = `/berita/${s.slug}`;

  return (
    <article
      className="hero searchable"
      id="hero"
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        if (start === null) return;
        const dx = e.changedTouches[0].clientX - start;
        if (Math.abs(dx) < 40) return;
        setCurrent((c) => (dx < 0 ? (c + 1) % total : (c - 1 + total) % total));
      }}
    >
      <img id="heroImg" src={s.img} alt="" fetchPriority={current === 0 ? 'high' : undefined} decoding="async" draggable={false} />
      <div className="shade"></div>
      <span className="tag" id="heroTag">
        {s.tag}
      </span>
      <button
        className="hero-nav prev"
        id="heroPrev"
        aria-label="Slide sebelumnya"
        type="button"
        onClick={() => setCurrent((c) => (c - 1 + total) % total)}
      >
        <svg>
          <use href="#i-left" />
        </svg>
      </button>
      <button
        className="hero-nav next"
        id="heroNext"
        aria-label="Slide berikutnya"
        type="button"
        onClick={() => setCurrent((c) => (c + 1) % total)}
      >
        <svg>
          <use href="#i-right" />
        </svg>
      </button>
      <div className="hero-text">
        <h1 id="heroTitle" onClick={() => router.push(href)}>
          {s.title}
        </h1>
        <p id="heroDesc">{s.desc}</p>
        <div className="hero-meta">
          <span>
            <svg>
              <use href="#i-calendar" />
            </svg>
            <em id="heroDate">{s.date}</em>
          </span>
          <i>•</i>
          <span>
            <svg>
              <use href="#i-clock" />
            </svg>
            3 min baca
          </span>
          <a href={href}>
            Baca Selengkapnya{' '}
            <svg>
              <use href="#i-arrow" />
            </svg>
          </a>
        </div>
      </div>
      <div className="dots" id="dots">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Slide ${i + 1}`}
            className={i === current ? 'on' : undefined}
            onClick={() => setCurrent(i)}
          />
        ))}
      </div>
    </article>
  );
}
