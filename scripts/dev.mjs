// Jalankan database lokal lalu Next.js dev dalam satu perintah.
// Agar pengembang tidak perlu membuka terminal terpisah untuk `npm run db:local`.
import { spawn } from 'node:child_process';
import net from 'node:net';

const PORT = Number(process.env.PGPORT || 5433);
const HOST = '127.0.0.1';

function portOpen() {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.on('connect', () => { socket.destroy(); resolve(true); });
    socket.on('timeout', () => { socket.destroy(); resolve(false); });
    socket.on('error', () => resolve(false));
    socket.connect(PORT, HOST);
  });
}

async function waitForPort(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await portOpen()) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

let dbProc = null;
const alreadyRunning = await portOpen();
if (!alreadyRunning) {
  console.log('[dev] Menjalankan PostgreSQL lokal...');
  dbProc = spawn('node', ['scripts/local-db.mjs'], { stdio: 'inherit' });
  dbProc.on('exit', (code) => {
    if (code !== 0 && code !== null) console.error('[dev] PostgreSQL berhenti dengan kode', code);
  });
  const ok = await waitForPort();
  if (!ok) {
    console.error('[dev] PostgreSQL tidak siap di port', PORT);
    if (dbProc) dbProc.kill();
    process.exit(1);
  }
  console.log('[dev] PostgreSQL siap.');
} else {
  console.log('[dev] PostgreSQL sudah berjalan di port', PORT);
}

const nextProc = spawn('npx', ['next', 'dev', '--turbopack'], { stdio: 'inherit', shell: true });
nextProc.on('exit', (code) => {
  if (dbProc) dbProc.kill();
  process.exit(code ?? 0);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    nextProc.kill(sig);
    if (dbProc) dbProc.kill();
  });
}
