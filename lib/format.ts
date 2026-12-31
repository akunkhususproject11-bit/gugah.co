// Format tanggal, jam, dan waktu baca (zona WIB / Asia/Jakarta).

const TZ = 'Asia/Jakarta';

export function formatTanggal(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

export function formatTanggalWaktu(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const tgl = formatTanggal(d);
  const jam = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace('.', ':');
  return `${tgl}, ${jam} WIB`;
}

export function formatJamWib(date: Date = new Date()): string {
  const jam = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(date).replace('.', ':');
  return `${jam} WIB`;
}

export function formatTanggalWib(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/** Waktu relatif untuk kartu berita: "1 menit yang lalu", "2 jam yang lalu", "3 hari yang lalu", lalu tanggal biasa. */
export function formatTanggalBerita(date: Date | string | null | undefined, now: Date = new Date()): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const diff = now.getTime() - d.getTime();
  if (diff >= 0 && diff < 7 * 24 * 3600 * 1000) {
    const menit = Math.floor(diff / 60000);
    if (menit < 1) return 'Baru saja';
    if (menit < 60) return `${menit} menit yang lalu`;
    const jam = Math.floor(menit / 60);
    if (jam < 24) return `${jam} jam yang lalu`;
    const hari = Math.floor(jam / 24);
    return `${hari} hari yang lalu`;
  }
  return formatTanggal(d);
}

export function bacaMenit(body: string): number {
  const teks = body.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/gi, ' ');
  const jumlah = teks.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(jumlah / 200));
}

/** Tanggal hari ini di WIB sebagai Date (tengah malam UTC untuk kolom @db.Date). */
export function hariIniWib(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const [y, m, d] = parts.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function wibDateInput(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  // YYYY-MM-DDTHH:mm untuk input datetime-local (nilai WIB)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return parts.replace(', ', 'T').replace(':', '').slice(0, 16).replace(/(\d{4}-\d{2}-\d{2})T(\d{2})(\d{2})/, '$1T$2:$3');
}
