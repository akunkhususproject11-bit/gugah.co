import type { Metadata } from 'next';
import { getStories, urlGambar } from '@/lib/queries';
import { formatTanggalBerita } from '@/lib/format';
import { StoryGallery } from '@/components/site/StoryGallery';

export const metadata: Metadata = {
  title: 'Galeri Foto',
  description: 'Galeri foto GUGAH.CO: momen penting dalam gambar, dikelompokkan per kategori.',
  alternates: { canonical: '/galeri' },
};

export default async function GaleriPage() {
  const stories = await getStories();
  const storyData = stories.map((st) => ({
    name: st.name,
    highlight: st.highlight,
    items: st.items.map((a) => ({
      slug: a.slug,
      title: a.title,
      date: formatTanggalBerita(a.publishedAt),
      img: urlGambar(a.cover?.key),
    })),
  }));
  return (
    <div id="view">
      <a className="v-back" href="/">
        ← Kembali ke Beranda
      </a>
      <h2 className="v-title">Galeri Foto</h2>
      {storyData.length ? (
        <StoryGallery stories={storyData} />
      ) : (
        <p className="v-empty">Belum ada galeri foto.</p>
      )}
    </div>
  );
}
