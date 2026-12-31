import { HeroSlider } from '@/components/site/HeroSlider';
import { StoryGallery } from '@/components/site/StoryGallery';
import { Breaking } from '@/components/site/Breaking';
import {
  getBannerCategories,
  getBreaking,
  getHeadlines,
  getLatestHome,
  getPopular,
  getRecommendations,
  getStories,
  urlGambarBeranda,
} from '@/lib/queries';
import { bacaMenit, formatTanggalBerita } from '@/lib/format';

export default async function HomePage() {
  const [headlines, latest, popular, recommendations, stories, banners, breaking] = await Promise.all([
    getHeadlines(),
    getLatestHome(),
    getPopular(),
    getRecommendations(),
    getStories(),
    getBannerCategories(),
    getBreaking(),
  ]);

  const slides = headlines.map((a) => ({
    slug: a.slug,
    tag: (a.category?.name ?? '').toUpperCase(),
    title: a.title,
    desc: a.excerpt,
    date: formatTanggalBerita(a.publishedAt),
    img: urlGambarBeranda(a.cover?.key),
  }));

  const storyData = stories.map((st) => ({
    name: st.name,
    highlight: st.highlight,
    items: st.items.map((a) => ({
      slug: a.slug,
      title: a.title,
      date: formatTanggalBerita(a.publishedAt),
      img: urlGambarBeranda(a.cover?.key),
    })),
  }));

  const chipClass = (slug?: string | null) => (slug === 'politik' ? 'red' : slug === 'ekbis' ? 'dark' : '');

  return (
    <main>
      <div className="top-break">
        <Breaking items={breaking.map((a) => ({ title: a.title, slug: a.slug }))} />
      </div>
      <section className="gallery">
        <div className="gal-head">
          <h2>Story</h2>
          <p>Momen penting dalam gambar</p>
          <a className="more" href="/galeri">
            Lihat Semua{' '}
            <svg>
              <use href="#i-arrow" />
            </svg>
          </a>
        </div>
        <StoryGallery stories={storyData} />
      </section>

      <section className="top-grid">
        <div className="col-main">
          {slides.length > 0 && <HeroSlider slides={slides} />}

          <section className="card latest">
            <div className="card-head">
              <h2>Berita Terbaru</h2>
              <a className="more" href="/indeks">
                Lihat Semua{' '}
                <svg>
                  <use href="#i-arrow" />
                </svg>
              </a>
            </div>
            {latest.map((a) => (
              <article className="news searchable" key={a.id} data-go={`/berita/${a.slug}`}>
                <img src={urlGambarBeranda(a.cover?.key)} alt="" loading="lazy" decoding="async" />
                <div>
                  <span className={`chip${chipClass(a.category?.slug) ? ' ' + chipClass(a.category?.slug) : ''}`}>
                    {a.category?.name ?? 'Berita'}
                  </span>
                  <h3>{a.title}</h3>
                  <p className="meta">
                    <svg>
                      <use href="#i-clock" />
                    </svg>
                    {formatTanggalBerita(a.publishedAt)} <i>•</i> {bacaMenit(a.body)} min baca
                  </p>
                </div>
              </article>
            ))}
          </section>
        </div>

        <aside className="col-side">
          <section className="card popular">
            <div className="card-head">
              <h2>
                <svg className="fire">
                  <use href="#i-fire" />
                </svg>
                Terpopuler
              </h2>
            </div>
            <ol>
              {popular.map((a, i) => (
                <li className="searchable" key={a.id} data-go={`/berita/${a.slug}`}>
                  <b>{i + 1}</b>
                  <div>
                    <h3>{a.title}</h3>
                    <p className="meta">
                      <svg>
                        <use href="#i-clock" />
                      </svg>
                      {formatTanggalBerita(a.publishedAt)}
                    </p>
                  </div>
                  <img src={urlGambarBeranda(a.cover?.key)} alt="" loading="lazy" decoding="async" />
                </li>
              ))}
            </ol>
          </section>

          <section className="card latest recommend">
            <div className="card-head">
              <h2>Rekomendasi</h2>
              <a className="more" href="/galeri">
                Lihat Semua{' '}
                <svg>
                  <use href="#i-arrow" />
                </svg>
              </a>
            </div>
            <div id="recList">
              {recommendations.map((a) => (
                <article className="news searchable" key={a.id} data-go={`/berita/${a.slug}`}>
                  <img src={urlGambarBeranda(a.cover?.key)} alt="" loading="lazy" decoding="async" />
                  <div>
                    <span className="chip">{a.category?.name ?? 'Berita'}</span>
                    <h3>{a.title}</h3>
                    <p className="meta">{formatTanggalBerita(a.publishedAt)}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </aside>
      </section>

      <section className="cats">
        {banners.map((c) => (
          <a key={c.id} href={`/kategori/${c.slug}`} style={{ ['--bg' as string]: `url(${urlGambarBeranda(c.coverKey)})` }}>
            <svg>
              <use href={`#${c.icon}`} />
            </svg>
            <span>
              <b>{c.name}</b>
              <small>
                {c.tagline}{' '}
                <svg>
                  <use href="#i-arrow" />
                </svg>
              </small>
            </span>
          </a>
        ))}
      </section>

      <p id="empty" hidden>
        Tidak ada berita yang cocok.
      </p>
    </main>
  );
}
