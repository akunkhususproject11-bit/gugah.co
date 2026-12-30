import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

const prisma = new PrismaClient();
const data = JSON.parse(readFileSync(path.join(process.cwd(), 'prisma', 'seed-data.json'), 'utf8'));

const WIB = 7 * 60 * 60 * 1000;
/** Tanggal di zona WIB (Asia/Jakarta) pukul 09:00 waktu setempat. */
const wibDate = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 9, 0, 0) - WIB);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000);

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90)
    .replace(/-$/, '');

const words = (html: string) => html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

// Pool paragraf pelengkap agar panjang isi cukup untuk estimasi waktu baca.
const FILLER = [
  'Warga berharap layanan dan kebijakan yang menyangkut kepentingan bersama dapat berjalan lebih cepat, transparan, dan mudah diakses oleh semua kalangan.',
  'Pengamat menilai langkah tersebut perlu disertai evaluasi berkala agar hasilnya terasa langsung di masyarakat, bukan hanya berhenti pada seremonial.',
  'Redaksi GUGAH.CO akan terus memantau perkembangan isu ini dan memperbarui laporan apabila ada keterangan resmi lanjutan dari pihak berwenang.',
  'Sejumlah pihak menyebut koordinasi lintas lembaga menjadi kunci agar persoalan serupa tidak terulang dan kepercayaan publik tetap terjaga.',
  'Data lapangan menunjukkan respons masyarakat cukup positif, meski masih ada beberapa kendala teknis yang perlu segera ditangani bersama.',
  'Pemerintah daerah diminta memastikan setiap tahapan kebijakan disosialisasikan dengan baik, terutama kepada kelompok rentan dan pelaku usaha kecil.',
  'Hingga berita ini diturunkan, pihak terkait belum memberikan keterangan tambahan mengenai jadwal pelaksanaan berikutnya.',
];

const LEAD_END = [
  'Berikut rangkuman informasi selengkapnya.',
  'Simak ulasan lengkapnya di bawah ini.',
  'Perkembangan terbaru mengarah pada hal tersebut.',
];

function buildBody(title: string, paragraphs: string[], targetWords: number, seed: number): string {
  const out = [...paragraphs];
  let n = 0;
  while (words(out.join(' ')) < targetWords) {
    out.push(FILLER[(seed + n) % FILLER.length]);
    n++;
    if (n > 12) break;
  }
  return out.map((p, i) => `<p>${i === 0 ? p : p}</p>`).join('\n');
}

type Seed = {
  title: string;
  cat: string;
  publishedAt: Date;
  img: string;
  excerpt: string;
  paras: string[];
  target: number;
  tags: string[];
  readMin?: number;
};

// 12 artikel sesuai prototipe (urutan mengikuti prototipe).
const articlesSeed: Seed[] = [
  {
    title: 'Pemprov Kepri Genjot Pembangunan Infrastruktur, Fokus pada Konektivitas dan Pelayanan Publik',
    cat: 'Daerah',
    publishedAt: wibDate(2026, 12, 29),
    img: 'hero-1',
    excerpt:
      'Pemerintah Provinsi Kepulauan Riau terus mempercepat pembangunan infrastruktur strategis guna mendukung pertumbuhan ekonomi daerah...',
    paras: [
      'Pemerintah Provinsi Kepulauan Riau terus mempercepat pembangunan infrastruktur strategis guna mendukung pertumbuhan ekonomi daerah. Fokus utama tahun ini adalah konektivitas antarpulau serta peningkatan kualitas pelayanan publik di seluruh kabupaten dan kota.',
      'Menurut keterangan pemerintah daerah, sejumlah ruas jalan utama, pelabuhan penyeberangan, dan fasilitas layanan publik menjadi prioritas. Proyek tersebut diharapkan memangkas biaya logistik dan mempermudah mobilitas warga sehari-hari.',
      'Selain infrastruktur fisik, digitalisasi layanan publik juga terus didorong. Warga diminta memanfaatkan kanal daring untuk pengurusan administrasi agar lebih hemat waktu dan biaya.',
      'Pemerintah daerah menegaskan pelaksanaan proyek akan dievaluasi secara berkala dan melibatkan masyarakat dalam pengawasan.',
    ],
    tags: ['Kepri', 'Infrastruktur', 'Pembangunan', 'Pelayanan Publik'],
    target: 430,
  },
  {
    title: 'Polda Kepri Mulai Operasi Zebra Seligi 2026, Utamakan Edukasi dan Keselamatan Berlalu Lintas',
    cat: 'Nasional',
    publishedAt: wibDate(2026, 11, 16),
    img: 'latest-1',
    excerpt:
      'Polda Kepri memulai Operasi Zebra Seligi 2026 dengan mengutamakan edukasi dan keselamatan berlalu lintas bagi pengguna jalan.',
    paras: [
      'Kepolisian Daerah Kepulauan Riau memulai Operasi Zebra Seligi 2026. Operasi kali ini mengutamakan edukasi kepada pengguna jalan sekaligus menegakkan aturan demi keselamatan berlalu lintas.',
      'Petugas akan ditempatkan di sejumlah ruas jalan rawan pelanggaran dan kecelakaan. Pengendara diajak melengkapi surat kendaraan serta memakai helm dan sabuk keselamatan.',
      'Selain penindakan, kegiatan ini juga diisi sosialisasi ke sekolah dan komunitas pengendara.',
    ],
    tags: ['Polda Kepri', 'Lalu Lintas', 'Operasi Zebra'],
    target: 230,
  },
  {
    title: 'DPRD Kepri Soroti Program Pembangunan Daerah 2027',
    cat: 'Politik',
    publishedAt: wibDate(2026, 11, 15),
    img: 'latest-2',
    excerpt: 'Program pembangunan daerah menjadi perhatian dewan.',
    paras: [
      'Dewan Perwakilan Rakyat Daerah Kepulauan Riau menyoroti rencana program pembangunan daerah tahun 2027. Anggota dewan meminta pemerintah memastikan program tepat sasaran dan berdampak langsung bagi masyarakat.',
      'Pembahasan mencakup prioritas infrastruktur, pendidikan, kesehatan, serta pemberdayaan ekonomi masyarakat pesisir dan pulau-pulau kecil.',
      'Dewan juga mendesak transparansi anggaran dan pelaporan berkala pelaksanaan setiap program.',
    ],
    tags: ['DPRD Kepri', 'Pembangunan', 'Anggaran'],
    target: 230,
  },
  {
    title: 'UMKM Kepri Dapat Angin Segar dari Program Digitalisasi',
    cat: 'Ekbis',
    publishedAt: wibDate(2026, 11, 14),
    img: 'latest-3',
    excerpt: 'Digitalisasi membuka peluang baru bagi pelaku usaha.',
    paras: [
      'Pelaku usaha mikro, kecil, dan menengah di Kepulauan Riau mendapat angin segar dari program digitalisasi. Program ini membantu pelaku usaha masuk ke pasar daring dan memperluas jangkauan pembeli.',
      'Peserta memperoleh pelatihan foto produk, pengelolaan toko daring, pencatatan keuangan sederhana, serta strategi pemasaran lewat media sosial.',
      'Dinas terkait berharap program tersebut meningkatkan daya saing UMKM lokal di tengah persaingan pasar yang semakin ketat.',
    ],
    tags: ['UMKM', 'Digitalisasi', 'Ekonomi'],
    target: 230,
  },
  {
    title: 'Tiga Gangguan Digital dalam Tiga Hari, Warga Kepri Perlu Kepastian soal Data Kependudukan',
    cat: 'Teknologi',
    publishedAt: hoursAgo(19),
    img: 'popular-1',
    excerpt:
      'Tiga gangguan layanan digital dalam tiga hari membuat warga Kepri membutuhkan kepastian soal keamanan dan keabsahan data kependudukan mereka.',
    paras: [
      'Tiga gangguan layanan digital yang terjadi dalam tiga hari terakhir membuat warga Kepulauan Riau membutuhkan kepastian soal data kependudukan mereka. Gangguan berdampak pada layanan administrasi di sejumlah daerah.',
      'Warga mengeluhkan proses pengurusan dokumen menjadi tertunda. Mereka meminta pemerintah dan pengelola layanan menjelaskan penyebab gangguan serta menjamin keamanan data.',
      'Pengamat teknologi informasi menilai perlu ada audit berkala dan mitigasi risiko pada sistem layanan publik yang terhubung ke basis data kependudukan.',
    ],
    tags: ['Data Kependudukan', 'Keamanan Siber', 'Layanan Digital'],
    target: 230,
  },
  {
    title: 'Dari Wacana Jadi Kebijakan, Rakyat Kepri Diajak Bicara?',
    cat: 'Politik',
    publishedAt: wibDate(2026, 12, 29),
    img: 'popular-2',
    excerpt:
      'Partisipasi publik dalam penyusunan kebijakan di Kepri menjadi sorotan, terutama soal seberapa luas ruang dialog yang dibuka untuk warga.',
    paras: [
      'Partisipasi publik dalam penyusunan kebijakan di Kepulauan Riau kembali menjadi sorotan. Warga berharap ruang dialog tidak berhenti pada seremonial, tetapi berlanjut sampai tahap evaluasi.',
      'Sejumlah organisasi masyarakat sipil mendorong pemerintah membuka kanal masukan yang mudah diakses, termasuk bagi warga di daerah kepulauan.',
      'Mereka menilai kebijakan yang lahir dari proses partisipatif biasanya lebih diterima dan lebih mudah dijalankan di lapangan.',
    ],
    tags: ['Kebijakan Publik', 'Partisipasi', 'Kepri'],
    target: 230,
  },
  {
    title: 'Serangan Siber 24 Desember di Singapura dan Gangguan Dukcapil di Kepri',
    cat: 'Teknologi',
    publishedAt: wibDate(2026, 12, 29),
    img: 'popular-3',
    excerpt:
      'Insiden serangan siber di Singapura pada 24 Desember dikaitkan dengan gangguan layanan kependudukan di sejumlah daerah Kepri.',
    paras: [
      'Insiden serangan siber yang menerpa sejumlah layanan digital di Singapura pada 24 Desember disebut berkaitan dengan gangguan layanan kependudukan di Kepri. Pemerintah daerah terus berkoordinasi dengan pengelola sistem pusat.',
      'Petugas layanan di lapangan menyiapkan skema manual sementara agar warga tetap dapat mengurus dokumen penting.',
      'Pakar keamanan siber menekankan pentingnya pencadangan data, pemantauan lalu lintas jaringan, dan pembaruan sistem secara rutin.',
    ],
    tags: ['Keamanan Siber', 'Dukcapil', 'Data Kependudukan'],
    target: 230,
  },
  {
    title: 'Gangguan SIAK Nasional, Layanan Dukcapil Bintan Terganggu',
    cat: 'Daerah',
    publishedAt: wibDate(2026, 12, 28),
    img: 'popular-4',
    excerpt:
      'Gangguan pada Sistem Informasi Administrasi Kependudukan (SIAK) nasional membuat layanan Dukcapil Bintan terganggu sementara waktu.',
    paras: [
      'Gangguan pada Sistem Informasi Administrasi Kependudukan nasional membuat layanan Dinas Kependudukan dan Pencatatan Sipil Bintan terganggu. Warga yang hendak mengurus dokumen diminta bersabar dan memantau informasi resmi.',
      'Petugas mencatat permohonan warga untuk dilayani setelah sistem kembali normal. Layanan darurat tetap disiapkan untuk kasus mendesak.',
      'Pemerintah kabupaten menyampaikan permohonan maaf atas ketidaknyamanan yang timbul.',
    ],
    tags: ['Dukcapil', 'SIAK', 'Bintan'],
    target: 230,
  },
  {
    title: 'Kemenhub Pastikan Kesiapan Transportasi Jelang Tahun Baru',
    cat: 'Nasional',
    publishedAt: wibDate(2026, 12, 29),
    img: 'popular-5',
    excerpt:
      'Kementerian Perhubungan memastikan kesiapan sarana dan prasarana transportasi menghadapi lonjakan pergerakan masyarakat menjelang Tahun Baru.',
    paras: [
      'Kementerian Perhubungan memastikan kesiapan transportasi menjelang libur Tahun Baru. Pemeriksaan sarana, penambahan jadwal, dan posko pengamanan disiapkan di simpul-simpul perjalanan utama.',
      'Operator diimbau memastikan aspek keselamatan, kenyamanan, dan keterjangkauan tarif bagi penumpang.',
      'Masyarakat diimbau merencanakan perjalanan lebih awal dan memantau informasi cuaca.',
    ],
    tags: ['Transportasi', 'Tahun Baru', 'Kemenhub'],
    target: 230,
  },
  {
    title: 'Pemerintah Perkuat Layanan Publik Digital untuk Masyarakat',
    cat: 'Nasional',
    publishedAt: wibDate(2026, 12, 29),
    img: 'hero-1',
    excerpt:
      'Pemerintah memperkuat layanan publik digital agar proses administrasi lebih cepat, mudah, dan transparan bagi masyarakat.',
    paras: [
      'Pemerintah memperkuat layanan publik digital untuk masyarakat. Integrasi antarsistem dan penyederhanaan alur layanan menjadi fokus agar proses administrasi lebih cepat dan transparan.',
      'Masyarakat akan memperoleh akses informasi status permohonan serta kanal pengaduan yang responsif.',
      'Penguatan keamanan data menjadi bagian penting dari pengembangan layanan tersebut.',
    ],
    tags: ['Layanan Digital', 'Pemerintah', 'Administrasi'],
    target: 230,
  },
  {
    title: 'BI: Ekonomi Indonesia Tetap Solid di 2026',
    cat: 'Ekbis',
    publishedAt: wibDate(2026, 12, 29),
    img: 'hero-1',
    excerpt:
      'Bank Indonesia menilai ekonomi Indonesia tetap solid di 2026, ditopang permintaan domestik dan pengendalian inflasi yang terjaga.',
    paras: [
      'Bank Indonesia menilai kondisi ekonomi Indonesia tetap solid di 2026. Permintaan domestik yang terjaga serta inflasi yang terkendali menopang ketahanan ekonomi nasional.',
      'Bank sentral akan terus mencermati risiko global dan memperkuat koordinasi kebijakan dengan pemerintah.',
      'Pelaku usaha diminta memanfaatkan momentum tersebut untuk menjaga iklim investasi.',
    ],
    tags: ['Ekonomi', 'Bank Indonesia', 'Inflasi'],
    target: 230,
  },
  {
    title: 'Polda Kepri Mulai Operasi Zebra Seligi 2026',
    cat: 'Nasional',
    publishedAt: wibDate(2026, 11, 16),
    img: 'hero-2',
    excerpt: 'Operasi mengutamakan edukasi dan keselamatan berlalu lintas.',
    paras: [
      'Polda Kepulauan Riau menggelar Operasi Zebra Seligi 2026 dengan mengutamakan edukasi dan keselamatan berlalu lintas. Kegiatan dilaksanakan di jalur utama dan titik rawan kecelakaan.',
      'Personel mengingatkan pengendara agar melengkapi administrasi kendaraan dan mematuhi rambu-rambu.',
      'Edukasi menyasar pengendara sepeda motor yang menjadi mayoritas pengguna jalan di daerah.',
    ],
    tags: ['Polda Kepri', 'Lalu Lintas'],
    target: 230,
  },
];

async function main() {
  console.log('== Seed GUGAH.CO ==');
  mkdirSync(path.join(process.cwd(), 'storage', 'media', 'uploads'), { recursive: true });

  // Hapus data lama (urutan aman terhadap foreign key)
  await prisma.auditLog.deleteMany();
  await prisma.revision.deleteMany();
  await prisma.articleView.deleteMany();
  await prisma.placement.deleteMany();
  await prisma.articleTag.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.article.deleteMany();
  await prisma.media.deleteMany();
  await prisma.category.deleteMany();
  await prisma.page.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  // ---- Users ----
  const hash = (p: string) => bcrypt.hashSync(p, 12);
  const acak = () =>
    `${randomBytes(4).toString('hex')}${randomBytes(3).toString('base64url')}A!9`;
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'redaksi@gugah.co';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || acak();
  const editorPassword = process.env.SEED_EDITOR_PASSWORD || acak();
  const penulisPassword = process.env.SEED_PENULIS_PASSWORD || acak();
  const kontributorPassword = process.env.SEED_KONTRIBUTOR_PASSWORD || acak();
  const admin = await prisma.user.create({
    data: { name: 'Pemegang Sistem', email: adminEmail, passwordHash: hash(adminPassword), role: Role.master_admin, passwordChangedAt: new Date() },
  });
  const editor = await prisma.user.create({
    data: { name: 'Editor GUGAH', email: 'editor@gugah.co', passwordHash: hash(editorPassword), role: Role.editor, passwordChangedAt: new Date() },
  });
  const penulis = await prisma.user.create({
    data: { name: 'Penulis GUGAH', email: 'penulis@gugah.co', passwordHash: hash(penulisPassword), role: Role.penulis, passwordChangedAt: new Date() },
  });
  await prisma.user.create({
    data: { name: 'Kontributor GUGAH', email: 'kontributor@gugah.co', passwordHash: hash(kontributorPassword), role: Role.kontributor, passwordChangedAt: new Date() },
  });
  console.log('User dibuat (kata sandi acak, catat sekarang):');
  console.log('  Master Admin:', adminEmail, '/', adminPassword);
  console.log('  Editor: editor@gugah.co /', editorPassword);
  console.log('  Penulis: penulis@gugah.co /', penulisPassword);
  console.log('  Kontributor: kontributor@gugah.co /', kontributorPassword);

  // ---- Categories ----
  const top = [
    { name: 'Nasional', slug: 'nasional', sortOrder: 1 },
    { name: 'Daerah', slug: 'daerah', sortOrder: 2 },
    { name: 'Politik', slug: 'politik', sortOrder: 3 },
    { name: 'Hukum', slug: 'hukum', sortOrder: 4 },
    { name: 'Pendidikan', slug: 'pendidikan', sortOrder: 5 },
    { name: 'Sport', slug: 'sport', sortOrder: 6 },
    { name: 'Ekbis', slug: 'ekbis', sortOrder: 7 },
    { name: 'Hiburan', slug: 'hiburan', sortOrder: 8 },
    { name: 'Teknologi', slug: 'teknologi', sortOrder: 9 },
    { name: 'Gaya Hidup', slug: 'gaya-hidup', sortOrder: 10 },
    { name: 'Opini', slug: 'opini', sortOrder: 11 },
    { name: 'Video', slug: 'video', sortOrder: 12 },
  ];
  const banner = Object.fromEntries(data.cats.map((c: any) => [c.slug, c]));
  const catId: Record<string, string> = {};
  for (const c of top) {
    const b = banner[c.slug];
    const created = await prisma.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        sortOrder: c.sortOrder,
        tagline: b?.tagline ?? '',
        icon: b?.icon ?? '',
        coverKey: b ? `${b.key}.jpg` : null,
      },
    });
    catId[c.name] = created.id;
  }
  const subDaerah = ['Batam', 'Tanjungpinang', 'Bintan', 'Karimun'];
  for (let i = 0; i < subDaerah.length; i++) {
    const name = subDaerah[i];
    await prisma.category.create({
      data: { name, slug: slugify(name), parentId: catId['Daerah'], sortOrder: i + 1 },
    });
  }
  console.log('Kategori dibuat:', top.length + 4);

  // ---- Media (gambar dari prototipe) ----
  const mediaByKey: Record<string, { id: string; key: string; width: number; height: number }> = {};
  const mediaDir = path.join(process.cwd(), 'storage', 'media');
  for (const [key, url] of Object.entries<string>(data.media)) {
    const file = path.join(mediaDir, `${key}.jpg`);
    const meta = await sharp(file).metadata();
    const row = await prisma.media.create({
      data: {
        key: `${key}.jpg`,
        mime: 'image/jpeg',
        width: meta.width ?? 0,
        height: meta.height ?? 0,
        alt: 'Foto ilustrasi GUGAH.CO',
        credit: 'Dok. GUGAH.CO',
        uploadedBy: admin.id,
      },
    });
    mediaByKey[key] = { id: row.id, key: `${key}.jpg`, width: row.width, height: row.height };
  }
  console.log('Media dibuat:', Object.keys(mediaByKey).length, '(dari', Object.keys(data.media).length, 'url)');

  // ---- Tags ----
  const tagId: Record<string, string> = {};
  const allTags = Array.from(new Set(articlesSeed.flatMap((a) => a.tags)));
  for (const t of allTags) {
    const row = await prisma.tag.create({ data: { name: t, slug: slugify(t) } });
    tagId[t] = row.id;
  }

  // ---- Articles ----
  const artId: string[] = [];
  for (let i = 0; i < articlesSeed.length; i++) {
    const s = articlesSeed[i];
    const body = buildBody(s.title, s.paras, s.target, i);
    const cover = mediaByKey[s.img];
    const created = await prisma.article.create({
      data: {
        slug: slugify(s.title),
        title: s.title,
        excerpt: s.excerpt,
        body,
        status: 'published',
        categoryId: catId[s.cat],
        authorId: i % 2 === 0 ? penulis.id : editor.id,
        editorId: editor.id,
        coverMediaId: cover.id,
        publishedAt: s.publishedAt,
        createdAt: s.publishedAt,
        tags: { create: s.tags.map((t) => ({ tagId: tagId[t] })) },
      },
    });
    artId.push(created.id);
    await prisma.revision.create({
      data: {
        articleId: created.id,
        userId: editor.id,
        snapshot: { title: s.title, excerpt: s.excerpt, body, status: 'published' },
        note: 'Terbit perdana',
      },
    });
  }
  console.log('Artikel dibuat:', artId.length);

  // ---- Placements ----
  const now = new Date();
  const day = 24 * 3600 * 1000;
  // Headline: 4 slide sesuai prototipe (urutan: Pemprov, Polda singkat, DPRD, UMKM)
  const headline = [artId[0], artId[11], artId[2], artId[3]];
  await prisma.placement.createMany({
    data: headline.map((id, position) => ({
      type: 'headline' as const,
      articleId: id,
      position,
      startsAt: new Date(now.getTime() - day),
    })),
  });
  // Berita Terbaru (slot editorial): Polda, DPRD, UMKM
  const latest = [artId[1], artId[2], artId[3]];
  await prisma.placement.createMany({
    data: latest.map((id, position) => ({
      type: 'latest' as const,
      articleId: id,
      position,
      startsAt: new Date(now.getTime() - day),
    })),
  });
  // Breaking news: 3 item sesuai prototipe
  const breaking = [artId[9], artId[8], artId[10]];
  await prisma.placement.createMany({
    data: breaking.map((id, position) => ({
      type: 'breaking' as const,
      articleId: id,
      position,
      startsAt: new Date(now.getTime() - day),
      endsAt: new Date(now.getTime() + 14 * day),
    })),
  });
  // Rekomendasi: 4 item (3 tampil di beranda, 4 di story)
  const rec = [artId[5], artId[0], artId[4], artId[6]];
  await prisma.placement.createMany({
    data: rec.map((id, position) => ({
      type: 'recommendation' as const,
      articleId: id,
      position,
      startsAt: new Date(now.getTime() - day),
    })),
  });
  // Story: sorotan Rekomendasi (categoryId null) + 5 kategori.
  // articleId = artikel utama (lead) agar tampilan awal story sama dengan prototipe.
  const storyCats: { name: string; lead: string }[] = [
    { name: 'Daerah', lead: artId[0] },
    { name: 'Nasional', lead: artId[1] },
    { name: 'Politik', lead: artId[2] },
    { name: 'Ekbis', lead: artId[3] },
    { name: 'Teknologi', lead: artId[4] },
  ];
  await prisma.placement.create({
    data: { type: 'story', categoryId: null, position: 0, startsAt: new Date(now.getTime() - day) },
  });
  for (let i = 0; i < storyCats.length; i++) {
    await prisma.placement.create({
      data: {
        type: 'story',
        categoryId: catId[storyCats[i].name],
        articleId: storyCats[i].lead,
        position: i + 1,
        startsAt: new Date(now.getTime() - day),
      },
    });
  }
  console.log('Penempatan dibuat: headline 4, latest 3, breaking 3, recommendation 4, story 6');

  // ---- Article views (7 hari terakhir; menentukan urutan Terpopuler) ----
  const weights: Record<number, number> = { 4: 120, 5: 95, 6: 80, 7: 60, 8: 45, 0: 12, 1: 8, 2: 7, 3: 6, 9: 6, 10: 5, 11: 4 };
  const todayWib = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - WIB + 12 * 3600 * 1000);
  for (let d = 0; d < 7; d++) {
    const date = new Date(todayWib.getTime() - d * day);
    for (const [idx, w] of Object.entries(weights)) {
      await prisma.articleView.create({
        data: { articleId: artId[Number(idx)], date, count: Math.round(w * (1 - d * 0.05)) },
      });
    }
  }
  console.log('Artikel dilihat (7 hari) dibuat');

  // ---- Halaman statis ----
  const pageBodies: Record<string, string> = {
    'tentang-kami':
      '<p>GUGAH.CO adalah portal berita yang menyajikan informasi aktual, terpercaya, dan inspiratif. Kami menghadirkan kabar daerah, nasional, politik, hukum, pendidikan, ekonomi, olahraga, hiburan, gaya hidup, dan teknologi.</p><p>Kami berkomitmen pada kerja jurnalistik yang verifikatif dan berpedoman pada Kode Etik Jurnalistik serta Pedoman Pemberitaan Media Siber.</p>',
    redaksi:
      '<p>Susunan redaksi GUGAH.CO meliputi Pemimpin Redaksi, Dewan Redaksi, Editor, Penulis, dan Kontributor. Nama-nama personel redaksi akan ditampilkan di halaman ini.</p><p>Redaksi dapat dihubungi melalui kanal kontak resmi yang tercantum di footer situs.</p>',
    'pedoman-media':
      '<p>GUGAH.CO berpedoman pada Pedoman Pemberitaan Media Siber, termasuk kewajiban melakukan verifikasi, menyajikan berita berimbang, serta membuka ruang hak jawab dan hak koreksi bagi pihak yang diberitakan.</p><p>Setiap koreksi ditandai secara jelas dan dicatat dalam riwayat revisi artikel.</p>',
    'kebijakan-privasi':
      '<p>GUGAH.CO menghormati pelindungan data pribadi pembaca sesuai UU 27/2022. Kami mengumpulkan data paling terbatas yang diperlukan untuk mengukur pembaca dan meningkatkan layanan, misalnya jumlah kunjungan halaman.</p><p>Data tidak dijual kepada pihak ketiga. Permintaan terkait data pribadi dapat dikirim ke kanal kontak resmi redaksi.</p>',
    disclaimer:
      '<p>Isi berita, opini, dan tautan pihak ketiga di GUGAH.CO disajikan untuk kepentingan informasi publik. Redaksi tidak bertanggung jawab atas perubahan isi situs lain yang ditautkan.</p><p>Iklan dan konten bersponsor akan diberi label yang jelas.</p>',
    iklan:
      '<p>GUGAH.CO menyediakan slot iklan di halaman publik. Informasi jenis slot, ukuran, tarif, dan kontak bagian iklan akan diumumkan di halaman ini.</p><p>Setiap iklan berbayar diberi label sesuai ketentuan periklanan dan Pedoman Pemberitaan Media Siber.</p>',
    kontak:
      '<p><strong>PT. Tarekah Hade Rancage</strong><br>Jalan Ganda Negara No. 17, RT 17 RW 09, Kelurahan Nagri Kidul, Kabupaten Purwakarta, Jawa Barat 41111</p><p>Email: <a href="mailto:redaksi@gugah.co">redaksi@gugah.co</a><br>WhatsApp: <a href="https://wa.me/628788810980">0878-8881-0980</a></p><p>YouTube: <a href="https://www.youtube.com/@GUGAHCO">@GUGAHCO</a><br>Instagram: <a href="https://www.instagram.com/gugahco/">@gugahco</a><br>TikTok: <a href="https://www.tiktok.com/@gugahco">@gugahco</a></p><p>Untuk hak jawab, koreksi berita, atau kerja sama iklan, tulis subjek yang jelas pada pesan Anda.</p>',
  };
  for (const [slug, p] of Object.entries<any>(data.pages)) {
    await prisma.page.create({
      data: {
        slug,
        title: p.title === 'Pedoman Media' ? 'Pedoman Media Siber' : p.title,
        body: pageBodies[slug] ?? `<p>${p.body}</p>`,
      },
    });
  }
  console.log('Halaman statis dibuat:', Object.keys(data.pages).length);

  console.log('Selesai. Login CMS: admin@gugah.co / Editor: editor@gugah.co (password awal ada di README).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
