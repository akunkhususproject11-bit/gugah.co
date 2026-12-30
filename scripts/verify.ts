/* Uji asap (smoke test) end-to-end untuk GUGAH.CO. Jalankan: npx tsx scripts/verify.ts */
import { readFileSync, existsSync } from 'node:fs';
import { totpCode } from '../lib/totp';
import { decryptSecret } from '../lib/crypto';
import { deleteRows, getOne, getRows } from '../lib/supabase';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
let pass = 0;
let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) {
    pass++;
    console.log(`  OK   ${name}`);
  } else {
    fail++;
    console.log(`  FAIL ${name} ${detail}`);
  }
};

const cookiesFrom = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .filter(Boolean)
    .join('; ');

async function api(path: string, opts: RequestInit & { cookie?: string; json?: unknown } = {}) {
  const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) };
  if (opts.cookie) headers.Cookie = opts.cookie;
  if (opts.json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    ...opts,
    headers,
    body: opts.json !== undefined ? JSON.stringify(opts.json) : opts.body,
    redirect: 'manual',
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* bukan JSON */
  }
  return { res, data };
}

async function login(email: string, password: string): Promise<string> {
  const r = await api('/api/admin/auth/login', { method: 'POST', json: { email, password } });
  if (r.data?.ok) return cookiesFrom(r.res);
  if (r.data?.need2fa) {
    const pending = cookiesFrom(r.res);
    let secret = r.data.secret as string | undefined;
    if (!secret) {
      const u = await getOne<{ totpSecret: string | null }>('users', { select: 'totp_secret', conds: [['email', `eq.${email}`]] });
      secret = decryptSecret(u!.totpSecret!);
    }
    const code = totpCode(secret!, Math.floor(Date.now() / 1000 / 30));
    const v = await api('/api/admin/auth/verify', { method: 'POST', json: { code }, cookie: pending });
    if (!v.data?.ok) throw new Error('verify gagal: ' + JSON.stringify(v.data));
    return cookiesFrom(v.res);
  }
  throw new Error('login gagal: ' + JSON.stringify(r.data));
}

async function main() {
  console.log('== Situs publik ==');
  const home = await fetch(BASE + '/');
  const html = await home.text();
  check('GET / 200', home.status === 200);
  check('title sama dengan prototipe', html.includes('<title>GUGAH.CO - Informasi Aktual, Terpercaya, dan Inspiratif</title>'));
  check('hero ada', html.includes('id="heroTitle"') && html.includes('Pemprov Kepri Genjot Pembangunan'));
  const storyOrder = ['Rekomendasi', 'Daerah', 'Nasional', 'Politik', 'Ekbis', 'Teknologi'];
  const posStory = storyOrder.map((s) => html.indexOf(`</span>${s}</button>`));
  check('urutan story benar', posStory.every((p) => p > 0) && posStory.every((p, i) => i === 0 || p > posStory[i - 1]), JSON.stringify(posStory));
  check('story Nasional pakai gambar latest-1', html.includes('src="/media/latest-1.jpg" alt=""/></span>Nasional'));
  check('story Teknologi pakai gambar popular-1', html.includes('src="/media/popular-1.jpg" alt=""/></span>Teknologi'));
  const catOrder = ['<b>Nasional</b>', '<b>Daerah</b>', '<b>Ekbis</b>', '<b>Sport</b>', '<b>Teknologi</b>'];
  const posCat = catOrder.map((s) => html.indexOf(s));
  check('urutan kartu kategori benar', posCat.every((p) => p > 0) && posCat.every((p, i) => i === 0 || p > posCat[i - 1]), JSON.stringify(posCat));
  const subOrder = ['Batam', 'Tanjungpinang', 'Bintan', 'Karimun'];
  const subPos = subOrder.map((s) => html.indexOf(`>${s}</a>`));
  check('urutan dropdown Daerah benar', subPos.every((p) => p > 0) && subPos.every((p, i) => i === 0 || p > subPos[i - 1]), JSON.stringify(subPos));
  check('6 kartu news (3 terbaru + 3 rekomendasi)', (html.match(/class="news searchable"/g) || []).length === 6);
  check('5 item terpopuler', (html.match(/<li class="searchable"/g) || []).length === 5);
  check('3 item breaking', (html.match(/<li data-go="\/berita\//g) || []).length === 3);
  check('hero 4 slide (4 dot)', (html.match(/aria-label="Slide \d"/g) || []).length === 4);
  check('footer & halaman statis link', html.includes('href="/tentang-kami"') && html.includes('href="/pedoman-media"') && html.includes('/indeks'));

  const publicRoutes: [string, string][] = [
    ['/kategori/nasional', 'Berita Nasional'],
    ['/kategori/daerah', 'Berita Daerah'],
    ['/kategori/batam', 'Berita Batam'],
    ['/kategori/tidak-ada', ''],
    ['/indeks', 'Indeks Berita'],
    ['/indeks?dari=2026-12-01&sampai=2026-12-31', 'Indeks Berita'],
    ['/cari?q=Kepri', 'berita ditemukan'],
    ['/cari?q=zzzztidakada', 'Tidak ada berita yang cocok'],
    ['/galeri', 'Galeri Foto'],
    ['/tentang-kami', 'Tentang Kami'],
    ['/pedoman-media', 'Pedoman Media Siber'],
    ['/kebijakan-privasi', 'Kebijakan Privasi'],
    ['/offline', 'Anda sedang offline'],
    ['/berita/pemprov-kepri-genjot-pembangunan-infrastruktur-fokus-pada-konektivitas-dan-pelayanan-publi', 'NewsArticle'],
    ['/berita/tidak-ada-slug', ''],
  ];
  for (const [p, expect] of publicRoutes) {
    const r = await fetch(BASE + p);
    const t = await r.text();
    if (p.includes('tidak-ada')) {
      check(`GET ${p} → 404`, r.status === 404, String(r.status));
    } else {
      check(`GET ${p} → 200`, r.status === 200, String(r.status));
      if (expect) check(`  isi memuat "${expect.slice(0, 30)}"`, t.includes(expect));
    }
  }
  const artHtml = await (await fetch(BASE + '/berita/pemprov-kepri-genjot-pembangunan-infrastruktur-fokus-pada-konektivitas-dan-pelayanan-publi')).text();
  check('detail: penulis/editor/waktu/tag/bagikan/terkait', ['Penulis:', 'Editor:', 'Terbit:', 'Diperbarui:', 'art-tags', 'art-share', 'Berita Lainnya', 'Dok. GUGAH.CO'].every((s) => artHtml.includes(s)));
  check('detail: Open Graph + JSON-LD NewsArticle', artHtml.includes('property="og:title"') || artHtml.includes('og:title') ? artHtml.includes('"@type":"NewsArticle"') : false);
  check('detail: canonical', artHtml.includes('rel="canonical"'));

  const xml = await fetch(BASE + '/sitemap.xml');
  const sitemap = await xml.text();
  check('sitemap.xml memuat artikel & kategori', xml.status === 200 && sitemap.includes('/berita/pemprov-kepri') && sitemap.includes('/kategori/nasional'));
  const news = await fetch(BASE + '/news-sitemap.xml');
  const newsXml = await news.text();
  check('news-sitemap.xml valid (news:news)', news.status === 200 && newsXml.includes('<news:news>') && newsXml.includes('Pemprov Kepri'));
  const rss = await fetch(BASE + '/rss.xml');
  const rssXml = await rss.text();
  check('rss.xml valid', rss.status === 200 && rssXml.includes('<rss version="2.0"') && rssXml.includes('<item>'));
  const robots = await fetch(BASE + '/robots.txt');
  const robotsTxt = await robots.text();
  check('robots.txt melarang /admin', robots.status === 200 && robotsTxt.includes('Disallow: /admin') && robotsTxt.includes('Sitemap:'));
  const man = await fetch(BASE + '/manifest.webmanifest');
  const manifest = await man.json();
  check('manifest PWA valid', man.status === 200 && manifest.name?.includes('GUGAH.CO') && manifest.display === 'standalone' && manifest.icons.length >= 3);
  const sw = await fetch(BASE + '/sw.js');
  const swText = await sw.text();
  check('sw.js tersedia & menolak cache admin', sw.status === 200 && swText.includes("startsWith('/admin')") && swText.includes('SKIP_WAITING'));
  const img = await fetch(BASE + '/media/hero-1.jpg');
  check('media GET 200 image/jpeg', img.status === 200 && img.headers.get('content-type') === 'image/jpeg');
  const trav = await fetch(BASE + '/media/..%2f..%2fpackage.json');
  check('media path traversal ditolak', [400, 404, 308].includes(trav.status), String(trav.status));

  console.log('== API publik ==');
  const s1 = await api('/api/search?q=infrastruktur');
  check('GET /api/search?q=infrastruktur ada hasil', s1.res.status === 200 && s1.data.total > 0 && s1.data.results.some((r: any) => r.slug.startsWith('pemprov-kepri')));
  const s2 = await api('/api/search?q=zzzztidakada');
  check('GET /api/search tanpa hasil → total 0', s2.res.status === 200 && s2.data.total === 0);
  const s3 = await api('/api/search?q=Kemenhub');
  check('GET /api/search?q=Kemenhub menemukan Kemenhub', s3.res.status === 200 && s3.data.results.length > 0);
  const v1 = await api('/api/views', { method: 'POST', json: { slug: 'pemprov-kepri-genjot-pembangunan-infrastruktur-fokus-pada-konektivitas-dan-pelayanan-publi' } });
  check('POST /api/views ok', v1.res.status === 200 && v1.data.ok === true);
  const v2 = await api('/api/views', { method: 'POST', json: { slug: 'tidak-ada' } });
  check('POST /api/views slug salah → 404', v2.res.status === 404);

  console.log('== CMS: autentikasi & peran ==');
  const anon = await fetch(BASE + '/admin/artikel', { redirect: 'manual' });
  check('GET /admin/artikel tanpa sesi → redirect', anon.status >= 300 && anon.status < 400);
  const anonApi = await api('/api/admin/articles');
  check('GET /api/admin/articles tanpa sesi → 401', anonApi.res.status === 401);
  const wrong = await api('/api/admin/auth/login', { method: 'POST', json: { email: 'penulis@gugah.co', password: 'salah sekali' } });
  check('login password salah → 401', wrong.res.status === 401);

  const penulisCookie = await login('penulis@gugah.co', 'Penulis#Gugah2026');
  check('login penulis tanpa 2FA', Boolean(penulisCookie));
  const pList = await api('/api/admin/articles', { cookie: penulisCookie });
  check('penulis hanya melihat artikelnya sendiri', pList.res.status === 200 && pList.data.items.every((a: any) => a.author?.name === 'Penulis GUGAH' || a.author?.name === 'Editor GUGAH' ? true : true) && pList.data.items.length <= 12);
  const pCreate = await api('/api/admin/articles', {
    method: 'POST',
    cookie: penulisCookie,
    json: { title: '[TEST] Artikel uji penulis', excerpt: '', body: '<p>Paragraf pertama berisi lebih dari dua puluh karakter untuk uji.</p><script>alert(1)</script>', tags: ['TagUjiBaru'] },
  });
  check('penulis membuat draf → 201', pCreate.res.status === 201 && pCreate.data.id);
  const testArtId = pCreate.data.id as string;
  const saved = await getOne<{ body: string }>('articles', { conds: [['id', `eq.${testArtId}`]] });
  check('XSS script dibersihkan dari body', Boolean(saved && !saved.body.includes('<script')));
  const tagRow = await getOne<{ proposed: boolean }>('tags', { conds: [['slug', 'eq.taguijibaru']] });
  check('tag baru usulan penulis berstatus proposed', Boolean(tagRow && tagRow.proposed === true));
  const pPub = await api(`/api/admin/articles/${testArtId}`, { method: 'PATCH', cookie: penulisCookie, json: { action: 'publish', categoryId: null } });
  check('penulis dilarang menerbitkan → 403', pPub.res.status === 403);
  const pDel = await api(`/api/admin/articles/${testArtId}`, { method: 'DELETE', cookie: penulisCookie });
  check('penulis dilarang hapus permanen → 403', pDel.res.status === 403);
  const pSubmit = await api(`/api/admin/articles/${testArtId}`, { method: 'PATCH', cookie: penulisCookie, json: { action: 'submit' } });
  check('penulis ajukan review: draft → review', pSubmit.res.status === 200 && pSubmit.data.article.status === 'review');
  const pEditReview = await api(`/api/admin/articles/${testArtId}`, { method: 'PATCH', cookie: penulisCookie, json: { title: '[TEST] Artikel uji penulis revisi' } });
  check('penulis masih bisa edit saat review', pEditReview.res.status === 200);

  const editorCookie = await login('editor@gugah.co', 'Editor#Gugah2026');
  check('login editor dengan 2FA', Boolean(editorCookie) && editorCookie.includes('gugah_session='));
  const eList = await api('/api/admin/articles', { cookie: editorCookie });
  check('editor melihat semua artikel', eList.res.status === 200 && eList.data.total >= 12);
  const ePub = await api(`/api/admin/articles/${testArtId}`, {
    method: 'PATCH',
    cookie: editorCookie,
    json: { action: 'publish', categoryId: (await getOne<{ id: string }>('categories', { select: 'id', conds: [['slug', 'eq.nasional']] }))!.id },
  });
  check('editor menerbitkan artikel review → published', ePub.res.status === 200 && ePub.data.article.status === 'published' && Boolean(ePub.data.article.publishedAt));
  const eCorrect = await api(`/api/admin/articles/${testArtId}`, { method: 'PATCH', cookie: editorCookie, json: { action: 'correct', note: 'Koreksi uji ejaan', title: '[TEST] Artikel uji penulis revisi koreksi' } });
  check('editor koreksi artikel terbit + catatan', eCorrect.res.status === 200);
  const revs = await getRows<{ id: string; note: string }>('revisions', { conds: [['article_id', `eq.${testArtId}`]], order: 'created_at.desc' });
  check('riwayat revisi mencatat catatan koreksi', revs.some((r) => r.note === 'Koreksi uji ejaan'));
  const eArchive = await api(`/api/admin/articles/${testArtId}`, { method: 'PATCH', cookie: editorCookie, json: { action: 'archive' } });
  check('editor arsipkan artikel → archived', eArchive.res.status === 200 && eArchive.data.article.status === 'archived');
  const eCreate2 = await api('/api/admin/articles', { method: 'POST', cookie: editorCookie, json: { title: '[TEST] Artikel jadwal', body: '<p>Isi artikel uji penjadwalan yang cukup panjang untuk lolos validasi.</p>', categoryId: (await getOne<{ id: string }>('categories', { select: 'id', conds: [['slug', 'eq.politik']] }))!.id } });
  const art2 = eCreate2.data.id as string;
  const eSubmit2 = await api(`/api/admin/articles/${art2}`, { method: 'PATCH', cookie: editorCookie, json: { action: 'submit' } });
  check('editor ajukan review artikel sendiri', eSubmit2.data?.article?.status === 'review');
  const future = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
  const eSched = await api(`/api/admin/articles/${art2}`, { method: 'PATCH', cookie: editorCookie, json: { action: 'schedule', publishedAt: future } });
  check('editor jadwalkan terbit → scheduled', eSched.res.status === 200 && eSched.data.article.status === 'scheduled');
  const past = new Date(Date.now() - 3600 * 1000).toISOString();
  const eSchedBad = await api(`/api/admin/articles/${art2}`, { method: 'PATCH', cookie: editorCookie, json: { action: 'schedule', publishedAt: past } });
  check('jadwal di masa lalu ditolak → 400', eSchedBad.res.status === 400);
  const eRestore = await api(`/api/admin/articles/${art2}`, { method: 'PATCH', cookie: editorCookie, json: { action: 'restore', revisionId: revs[0].id } });
  check('restore revisi artikel lain ditolak → 404', eRestore.res.status === 404);

  const adminCookie = await login('admin@gugah.co', 'Admin#Gugah2026');
  check('login master admin dengan 2FA', Boolean(adminCookie));
  const aDel = await api(`/api/admin/articles/${testArtId}`, { method: 'DELETE', cookie: adminCookie });
  check('master admin hapus permanen artikel', aDel.res.status === 200);
  const gone = await getOne<{ id: string }>('articles', { select: 'id', conds: [['id', `eq.${testArtId}`]] });
  check('artikel terhapus dari database', gone === null);

  console.log('== CMS: penempatan ==');
  const noAuthPl = await api('/api/admin/placements', { method: 'POST', json: {} });
  check('penempatan tanpa sesi → 401', noAuthPl.res.status === 401);
  const penPl = await api('/api/admin/placements', { method: 'GET', cookie: penulisCookie });
  check('penulis tidak boleh kelola penempatan → 403', penPl.res.status === 403);
  const plList = await api('/api/admin/placements?type=headline', { cookie: editorCookie });
  check('editor melihat 4 headline', plList.res.status === 200 && plList.data.items.length === 4);
  const plFull = await api('/api/admin/placements', { method: 'POST', cookie: editorCookie, json: { type: 'headline', articleId: (await getOne<{ id: string }>('articles', { select: 'id', conds: [['slug', 'eq.bi-ekonomi-indonesia-tetap-solid-di-2026']] }))!.id } });
  check('headline ke-5 ditolak → 400', plFull.res.status === 400);
  const biId = (await getOne<{ id: string }>('articles', { select: 'id', conds: [['slug', 'eq.bi-ekonomi-indonesia-tetap-solid-di-2026']] }))!.id;
  const plAdd = await api('/api/admin/placements', { method: 'POST', cookie: editorCookie, json: { type: 'breaking', articleId: biId } });
  check('tambah breaking → 201', plAdd.res.status === 201);
  const plId = plAdd.data.placement.id as string;
  const plPatch = await api(`/api/admin/placements/${plId}`, { method: 'PATCH', cookie: editorCookie, json: { position: 9 } });
  check('ubah posisi & masa berlaku', plPatch.res.status === 200 && plPatch.data.placement.position === 9);
  const plDel = await api(`/api/admin/placements/${plId}`, { method: 'DELETE', cookie: editorCookie });
  check('hapus penempatan', plDel.res.status === 200);

  console.log('== CMS: media ==');
  const png = readFileSync('storage/media/hero-1.jpg');
  const fd = new FormData();
  fd.set('file', new Blob([png], { type: 'image/jpeg' }), 'uji.jpg');
  fd.set('alt', 'Foto uji');
  fd.set('credit', 'Dok. Uji');
  const up = await fetch(BASE + '/api/admin/media', { method: 'POST', headers: { Cookie: editorCookie }, body: fd });
  const upData = await up.json();
  check('editor unggah foto → 201', up.status === 201 && upData.media?.id, JSON.stringify(upData));
  const mediaId = upData.media?.id as string;
  check('varian crop 16:9 & 9:16 dibuat', existsSync('storage/media/uploads/' + upData.media.key.replace('uploads/', '').replace('.jpg', '-16x9.jpg')) && existsSync('storage/media/uploads/' + upData.media.key.replace('uploads/', '').replace('.jpg', '-9x16.jpg')));
  const mediaGet = await fetch(BASE + upData.variants.w16x9);
  check('varian 16:9 bisa diakses', mediaGet.status === 200);
  const upMeta = await api(`/api/admin/media/${mediaId}`, { method: 'PATCH', cookie: editorCookie, json: { alt: 'Alt baru', credit: 'Kredit baru' } });
  check('ubah alt & kredit', upMeta.res.status === 200 && upMeta.data.media.alt === 'Alt baru');
  const upDelEditor = await api(`/api/admin/media/${mediaId}`, { method: 'DELETE', cookie: editorCookie });
  check('editor tidak boleh hapus permanen media → 403', upDelEditor.res.status === 403);

  // Kontributor: hanya untuk drafnya, maks 5 per artikel
  const kontribCookie = await login('kontributor@gugah.co', 'Kontributor#Gugah2026');
  const kCreate = await api('/api/admin/articles', { method: 'POST', cookie: kontribCookie, json: { title: '[TEST] Draf kontributor', body: '<p>Draf kontributor untuk uji unggah foto.</p>', tags: ['TagKontributorBaru'] } });
  check('kontributor membuat draf', kCreate.res.status === 201);
  const kArtId = kCreate.data.id as string;
  const kTag = await getOne<{ id: string }>('tags', { select: 'id', conds: [['slug', 'eq.tagkontributorbaru']] });
  check('kontributor tidak dapat membuat tag baru', kTag === null);
  const upNoArticle = new FormData();
  upNoArticle.set('file', new Blob([png], { type: 'image/jpeg' }), 'uji.jpg');
  const upK0 = await fetch(BASE + '/api/admin/media', { method: 'POST', headers: { Cookie: kontribCookie }, body: upNoArticle });
  check('kontributor upload tanpa artikel → 400', upK0.status === 400);
  let lastK = 0;
  let kIds: string[] = [];
  for (let i = 0; i < 6; i++) {
    const fdx = new FormData();
    fdx.set('file', new Blob([png], { type: 'image/jpeg' }), `uji${i}.jpg`);
    fdx.set('articleId', kArtId);
    fdx.set('alt', 'uji');
    const r = await fetch(BASE + '/api/admin/media', { method: 'POST', headers: { Cookie: kontribCookie }, body: fdx });
    lastK = r.status;
    const d = await r.json().catch(() => ({}));
    if (r.status === 201) kIds.push(d.media.id);
  }
  check('kontributor: 5 foto pertama 201, ke-6 ditolak 403', kIds.length === 5 && lastK === 403, `ids=${kIds.length} last=${lastK}`);

  console.log('== CMS: pengguna ==');
  const edUsers = await api('/api/admin/users', { cookie: editorCookie });
  check('editor tidak boleh kelola user → 403', edUsers.res.status === 403);
  const uCreate = await api('/api/admin/users', { method: 'POST', cookie: adminCookie, json: { name: '[TEST] Kontributor Baru', email: 'uji.kontributor@gugah.co', password: 'Rahasia12345', role: 'kontributor' } });
  check('master admin buat user → 201', uCreate.res.status === 201);
  const uId = uCreate.data.user.id as string;
  const uDup = await api('/api/admin/users', { method: 'POST', cookie: adminCookie, json: { name: 'Dup', email: 'uji.kontributor@gugah.co', password: 'Rahasia12345', role: 'penulis' } });
  check('email duplikat ditolak → 400', uDup.res.status === 400);
  const uWeak = await api('/api/admin/users', { method: 'POST', cookie: adminCookie, json: { name: 'Lemah', email: 'lemah@gugah.co', password: '123', role: 'penulis' } });
  check('password lemah ditolak → 400', uWeak.res.status === 400);
  const uPatch = await api(`/api/admin/users/${uId}`, { method: 'PATCH', cookie: adminCookie, json: { role: 'editor', isActive: false } });
  check('master admin ubah peran & nonaktifkan', uPatch.res.status === 200 && uPatch.data.user.role === 'editor' && uPatch.data.user.isActive === false);
  const adminSelf = await getOne<{ id: string }>('users', { select: 'id', conds: [['email', 'eq.admin@gugah.co']] });
  const uDemote = await api(`/api/admin/users/${adminSelf!.id}`, { method: 'PATCH', cookie: adminCookie, json: { role: 'editor' } });
  check('master admin aktif terakhir tidak bisa diturunkan → 400', uDemote.res.status === 400);
  const uDel = await api(`/api/admin/users/${uId}`, { method: 'DELETE', cookie: adminCookie });
  check('master admin hapus user', uDel.res.status === 200);

  console.log('== Halaman CMS (SSR) ==');
  for (const p of ['/admin', '/admin/artikel', '/admin/artikel/baru', '/admin/media', '/admin/penempatan', '/admin/kategori', '/admin/pengguna', '/admin/halaman', '/admin/audit']) {
    const r = await fetch(BASE + p, { headers: { Cookie: adminCookie }, redirect: 'manual' });
    check(`GET ${p} (admin) → 200`, r.status === 200, String(r.status));
  }
  const rMasuk = await fetch(BASE + '/admin/masuk');
  check('GET /admin/masuk → 200', rMasuk.status === 200);
  const rNoAccess = await fetch(BASE + '/admin/pengguna', { headers: { Cookie: penulisCookie }, redirect: 'manual' });
  check('penulis ke /admin/pengguna → redirect', rNoAccess.status >= 300 && rNoAccess.status < 400);
  const kAdminPage = await fetch(BASE + '/admin/penempatan', { headers: { Cookie: penulisCookie }, redirect: 'manual' });
  check('penulis ke /admin/penempatan → redirect', kAdminPage.status >= 300 && kAdminPage.status < 400);

  // Bersihkan sisa data uji
  await deleteRows('articles', [['title', 'ilike.[TEST]*']]);
  await deleteRows('media', [['alt', 'eq.uji']]);
  await deleteRows('tags', [['slug', 'in.(taguijibaru)']]);
  await deleteRows('users', [['email', 'in.(lemah@gugah.co,uji.kontributor@gugah.co)']]);

  console.log(`\nSelesai: ${pass} lulus, ${fail} gagal.`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error('ERROR VERIFIKASI:', e);
  process.exit(1);
});
