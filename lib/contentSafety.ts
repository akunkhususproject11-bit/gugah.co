/**
 * Pemeriksaan keselamatan konten untuk GUGAH.CO.
 *
 * Tujuan: mencegah narasi yang terlalu grafis/eksplisit agar tidak
 * melanggar kebijakan Google (AdSense/Search) dan tidak menjadi cerita 18+.
 * Fungsi mengembalikan daftar kata/frasa yang terdeteksi; jika tidak kosong,
 * konten ditolak saat disimpan/diterbitkan.
 */

const VIOLENCE_TERMS = [
  'berlumuran darah', 'cucuran darah', 'tumpahan darah', 'genangan darah',
  'otak berhamburan', 'usus terburai', 'kepala putus', 'tangan putus',
  'gorok', 'gorokan', 'penggal', 'penggalan', 'cincang', 'cincangan',
  'tusuk', 'tusukan', 'sayat', 'sayatan', 'gorok leher', 'bunuh sadis',
  'sadis', 'brutal', 'mutilasi', 'mutilasi', 'mayat', 'bangkai',
  'tengkorak', 'tulang belulang', 'limbah darah',
];

const SEXUAL_TERMS = [
  'pencabulan', 'memperkosa', 'perkosa', 'perkosaan', 'cabul', 'cabulan',
  'telanjang', 'telanjang bulat', 'orgasme', 'sperma', 'ejakulasi',
  'masturbasi', 'pornografi', 'porno', 'erotis', 'erotika', 'bugil',
  'ranjang', 'bercumbu', 'bercinta', 'bersetubuh', 'senggama',
  'menjilat', 'memasukkan', 'alat kelamin', 'vagina', 'penis', 'klitoris',
  'payudara', 'pantat', 'moan', 'desah', 'nafsu', 'birahi',
];

const ALL_TERMS = [...VIOLENCE_TERMS, ...SEXUAL_TERMS];

export type ContentSafetyResult = { safe: boolean; flagged: string[] };

export function checkContentSafety(text: unknown): ContentSafetyResult {
  if (typeof text !== 'string' || !text) return { safe: true, flagged: [] };
  const lower = text.toLowerCase();
  const flagged: string[] = [];
  for (const term of ALL_TERMS) {
    // pencarian frasa dengan batas kata sederhana
    const re = new RegExp(`(^|[^a-z])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
    if (re.test(lower)) flagged.push(term);
  }
  // dedup
  const uniq = Array.from(new Set(flagged));
  return { safe: uniq.length === 0, flagged: uniq };
}

export function contentSafetyMessage(flagged: string[]): string {
  return `Konten mengandung kata/frasa yang terlalu grafis atau eksplisit dan berisiko melanggar kebijakan Google: ${flagged.join(', ')}. Kurangi detail grafis/eksplisit.`;
}