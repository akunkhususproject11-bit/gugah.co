/**
 * Kebijakan keamanan "Level 3" (tinggi) untuk GUGAH.CO.
 *
 * Lapisan tambahan (defense in depth) di atas query Prisma yang sudah
 * parameterized: validasi kata sandi kuat, deteksi SQL injection pada input
 * terstruktur, dan deteksi/penolakan tautan slot/judi/spam.
 */

// ---------- Kata sandi ----------

const COMMON_PASSWORDS = [
  'password', 'admin', '123456', '12345678', 'qwerty', 'letmein',
  'welcome', 'gugah', 'gugahco', 'redaksi', 'editor', 'penulis',
];

export function validatePassword(
  pw: unknown,
  ctx?: { email?: string; name?: string }
): { ok: boolean; error?: string } {
  if (typeof pw !== 'string' || pw.length === 0) {
    return { ok: false, error: 'Kata sandi wajib diisi.' };
  }
  if (pw.length < 12) {
    return { ok: false, error: 'Kata sandi minimal 12 karakter (keamanan level 3).' };
  }
  if (pw.length > 128) {
    return { ok: false, error: 'Kata sandi terlalu panjang.' };
  }
  if (/\s/.test(pw)) {
    return { ok: false, error: 'Kata sandi tidak boleh mengandung spasi.' };
  }
  if (!/[a-z]/.test(pw)) {
    return { ok: false, error: 'Kata sandi harus mengandung huruf kecil.' };
  }
  if (!/[A-Z]/.test(pw)) {
    return { ok: false, error: 'Kata sandi harus mengandung huruf besar.' };
  }
  if (!/[0-9]/.test(pw)) {
    return { ok: false, error: 'Kata sandi harus mengandung angka.' };
  }
  if (!/[^A-Za-z0-9]/.test(pw)) {
    return { ok: false, error: 'Kata sandi harus mengandung simbol.' };
  }
  if (/[\u0000-\u001f\u007f]/.test(pw)) {
    return { ok: false, error: 'Kata sandi mengandung karakter tidak valid.' };
  }
  const lower = pw.toLowerCase();
  if (COMMON_PASSWORDS.some((c) => lower.includes(c))) {
    return { ok: false, error: 'Kata sandi terlalu umum.' };
  }
  if (ctx?.email) {
    const local = ctx.email.split('@')[0].toLowerCase();
    if (local.length >= 3 && lower.includes(local)) {
      return { ok: false, error: 'Kata sandi tidak boleh mengandung email.' };
    }
  }
  if (ctx?.name) {
    const first = ctx.name.toLowerCase().split(/\s+/)[0];
    if (first.length >= 3 && lower.includes(first)) {
      return { ok: false, error: 'Kata sandi tidak boleh mengandung nama.' };
    }
  }
  return { ok: true };
}

// ---------- SQL injection (lapisan tambahan) ----------

const SQLI_PATTERNS: RegExp[] = [
  /(\bunion\b\s+\bselect\b)/i,
  /(\bselect\b[^;]*\bfrom\b)/i,
  /(\bor\b\s+\d+\s*=\s*\d+)/i,
  /(\band\b\s+\d+\s*=\s*\d+)/i,
  /(--|#|\/\*)/,
  /;\s*(drop|delete|insert|update|alter|create|truncate)\b/i,
  /\bxp_cmdshell\b/i,
  /\bpg_sleep\b/i,
  /\bsleep\s*\(/i,
  /\bbenchmark\s*\(/i,
  /\binformation_schema\b/i,
  /'\s*or\s*'/i,
  /"\s*or\s*"/i,
];

export function looksLikeSqlInjection(input: unknown): boolean {
  if (typeof input !== 'string') return false;
  return SQLI_PATTERNS.some((re) => re.test(input));
}

// ---------- Tautan slot / judi / spam ----------

const FORBIDDEN_HOST_KEYWORDS = [
  'slot', 'gacor', 'maxwin', 'judi', 'casino', 'togel', 'sbobet',
  'poker', 'taruhan', 'bandar', 'scatter', 'zeus', 'olympus',
  'pragmatic', 'pgsoft', 'habanero', 'microgaming', 'bonanza',
  'gambling', 'baccarat', 'roulette', 'blackjack', 'sportsbook',
  'jackpot', 'hoki', 'cuan',
];

const FORBIDDEN_URL_PHRASES = [
  'slot-gacor', 'slot gacor', 'slot online', 'judi online', 'casino online',
  'togel online', 'rtp live', 'rtp-live', 'akun pro', 'akun vip',
  'demo slot', 'maxwin', 'scatter', 'gacor', 'bandar togel', 'situs judi',
  'prediksi bola', 'bola parlay',
];

const FORBIDDEN_TLDS = new Set([
  'bet', 'casino', 'poker', 'slots', 'gambling',
]);

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'wa.me', 'youtube.com', 'www.youtube.com', 'youtu.be',
  'instagram.com', 'www.instagram.com', 'tiktok.com', 'www.tiktok.com',
  'facebook.com', 'www.facebook.com', 'x.com', 'www.x.com',
  'twitter.com', 'www.twitter.com', 'linkedin.com', 'www.linkedin.com',
]);

const OUR_HOSTS = new Set(['gugah.co', 'www.gugah.co', 'localhost']);

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi;
const BARE_DOMAIN_RE =
  /\b(?:[a-z0-9-]+\.)+(?:com|net|org|id|co\.id|bet|casino|poker|slots?|win|top|xyz|info|biz|io|me|tv|cc|site|online|live)\b(?:\/[^\s<>"')\]]*)?/gi;

export function isForbiddenUrl(raw: string): boolean {
  let url = (raw || '').trim();
  if (!url) return false;
  if (!/^https?:\/\//i.test(url) && !/^www\./i.test(url)) {
    url = 'https://' + url;
  }
  let host = '';
  let full = url.toLowerCase();
  try {
    const u = new URL(url);
    host = u.hostname.toLowerCase();
    full = (u.hostname + u.pathname + u.search + u.hash).toLowerCase();
  } catch {
    host = url.toLowerCase();
  }
  if (OUR_HOSTS.has(host)) return false;
  if (ALLOWED_EXTERNAL_HOSTS.has(host)) return false;

  for (const kw of FORBIDDEN_HOST_KEYWORDS) {
    if (host.includes(kw)) return true;
  }
  const tld = host.split('.').pop() || '';
  if (FORBIDDEN_TLDS.has(tld)) return true;
  for (const phrase of FORBIDDEN_URL_PHRASES) {
    if (full.includes(phrase)) return true;
  }
  for (const kw of FORBIDDEN_HOST_KEYWORDS) {
    // blokir hanya bila kata kunci muncul di host/path, bukan di query acak
    if (host.includes(kw)) return true;
  }
  return false;
}

export function findForbiddenLink(text: unknown): string | null {
  if (typeof text !== 'string' || !text) return null;
  const urls = new Set<string>();
  for (const m of text.matchAll(URL_RE)) urls.add(m[0]);
  for (const m of text.matchAll(BARE_DOMAIN_RE)) urls.add(m[0]);
  for (const u of urls) {
    if (isForbiddenUrl(u)) return u;
  }
  return null;
}

export function hasForbiddenContent(text: unknown): boolean {
  return findForbiddenLink(text) !== null;
}

// ---------- Input umum ----------

export function cleanText(input: unknown, max = 200): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function isSafeId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);
}
