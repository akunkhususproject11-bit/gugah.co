// Database PostgreSQL lokal untuk pengembangan (hanya untuk dev/uji).
// Produksi memakai PostgreSQL terkelola; arahkan DATABASE_URL ke sana.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync } from 'node:fs';

const port = Number(process.env.PGPORT || 5433);
const dbDir = './.pgdata';
mkdirSync(dbDir, { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: dbDir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: (m) => {
    // Pesan "database sudah ada" saat start bukan error; jangan tampilkan.
    if (/database .* already exists|STATEMENT:  CREATE DATABASE/.test(m)) return;
    console.log('[pg]', m);
  },
  onError: (e) => console.error('[pg]', e),
});

try {
  // Hanya inisialisasi cluster baru; data lama di .pgdata dipakai ulang.
  if (!existsSync(`${dbDir}/PG_VERSION`)) await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase('gugah');
  } catch {
    // database sudah ada
  }
  console.log(`PostgreSQL lokal siap: postgresql://postgres:postgres@localhost:${port}/gugah`);
  // Biarkan proses hidup selama terminal terbuka.
  process.on('SIGINT', async () => {
    await pg.stop();
    process.exit(0);
  });
  setInterval(() => {}, 1 << 30);
} catch (e) {
  console.error('Gagal menjalankan PostgreSQL lokal:', e);
  process.exit(1);
}
