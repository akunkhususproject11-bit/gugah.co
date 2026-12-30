// Klien REST Supabase (PostgREST) memakai URL + anon key.
// Env yang dipakai: VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
// Nama lama (SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY) tetap diterima sebagai cadangan.

export function supabaseUrl(): string {
  return (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
}

export function supabaseKey(): string {
  return (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  );
}

export function dbConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseKey());
}

function authHeaders(): Record<string, string> {
  const key = supabaseKey();
  const headers: Record<string, string> = { apikey: key };
  // Kunci JWT (anon lama) butuh header Authorization; kunci baru (sb_publishable_...) cukup apikey.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  return headers;
}

/** Kondisi filter PostgREST, contoh: ['status', 'eq.published']. */
export type Cond = [string, string];

type QueryParam = [string, string | number | boolean | undefined];

function qs(params: QueryParam[]): string {
  const parts: string[] = [];
  for (const [k, v] of params) {
    if (v === undefined || v === null) continue;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  }
  return parts.length ? `?${parts.join('&')}` : '';
}

async function request(
  method: string,
  path: string,
  opts: {
    query?: QueryParam[];
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<Response> {
  if (!dbConfigured()) {
    throw new Error('Supabase belum diatur. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.');
  }
  const headers: Record<string, string> = { ...authHeaders() };
  if (opts.prefer) headers.Prefer = opts.prefer;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${supabaseUrl()}/rest/v1/${path}${qs(opts.query ?? [])}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${method} ${path} gagal (${res.status}): ${text.slice(0, 300)}`);
  }
  return res;
}

const DATE_KEYS = new Set([
  'createdAt',
  'updatedAt',
  'publishedAt',
  'startsAt',
  'endsAt',
  'expiresAt',
  'lockedUntil',
  'lastLoginAt',
  'passwordChangedAt',
  'date',
]);

const ISO_RE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;

function camelKey(k: string): string {
  return k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

function fromValue(key: string | null, v: unknown): unknown {
  if (Array.isArray(v)) return v.map((x) => fromValue(null, x));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      out[camelKey(k)] = fromValue(camelKey(k), val);
    }
    return out;
  }
  if (key && typeof v === 'string' && DATE_KEYS.has(key) && ISO_RE.test(v)) return new Date(v);
  return v;
}

/** Ubah baris REST (snake_case) menjadi objek camelCase seperti hasil Prisma. */
export function fromRow<T = unknown>(row: unknown): T {
  return fromValue(null, row) as T;
}

function snakeKey(k: string): string {
  return k.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase());
}

/** Ubah objek camelCase menjadi baris snake_case untuk insert/update. */
export function toRow(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    out[snakeKey(k)] = v;
  }
  return out;
}

export type GetOpts = {
  select?: string;
  conds?: Cond[];
  order?: string;
  limit?: number;
  offset?: number;
};

/** SELECT baris dari tabel/view. */
export async function getRows<T = unknown>(table: string, o: GetOpts = {}): Promise<T[]> {
  const query: QueryParam[] = [];
  if (o.select) query.push(['select', o.select]);
  for (const c of o.conds ?? []) query.push(c as QueryParam);
  if (o.order) query.push(['order', o.order]);
  if (o.limit !== undefined) query.push(['limit', o.limit]);
  if (o.offset !== undefined) query.push(['offset', o.offset]);
  const res = await request('GET', table, { query });
  const rows = (await res.json()) as unknown[];
  return rows.map((r) => fromRow<T>(r));
}

/** Ambil satu baris pertama (atau null). */
export async function getOne<T = unknown>(table: string, o: GetOpts = {}): Promise<T | null> {
  const rows = await getRows<T>(table, { ...o, limit: 1 });
  return rows[0] ?? null;
}

/** Hitung baris sesuai filter. */
export async function countRows(table: string, conds: Cond[] = []): Promise<number> {
  const res = await request('HEAD', table, { query: conds as QueryParam[], prefer: 'count=exact' });
  const cr = res.headers.get('content-range') || '';
  const total = Number(cr.split('/')[1]);
  return Number.isFinite(total) ? total : 0;
}

/** INSERT baris. Kunci objek memakai camelCase. */
export async function insertRows<T = unknown>(
  table: string,
  rows: Record<string, unknown>[],
  opts: { onConflict?: string; merge?: boolean } = {}
): Promise<T[]> {
  const query: QueryParam[] = [];
  if (opts.onConflict) query.push(['on_conflict', opts.onConflict]);
  const prefer = opts.merge ? 'resolution=merge-duplicates,return=representation' : 'return=representation';
  const res = await request('POST', table, { query, body: rows.map(toRow), prefer });
  const data = (await res.json()) as unknown[];
  return data.map((r) => fromRow<T>(r));
}

/** UPDATE baris sesuai filter. */
export async function updateRows<T = unknown>(
  table: string,
  conds: Cond[],
  patch: Record<string, unknown>,
  opts: { select?: string } = {}
): Promise<T[]> {
  const query: QueryParam[] = [];
  if (opts.select) query.push(['select', opts.select]);
  for (const c of conds) query.push(c as QueryParam);
  const res = await request('PATCH', table, { query, body: toRow(patch), prefer: 'return=representation' });
  const data = (await res.json()) as unknown[];
  return data.map((r) => fromRow<T>(r));
}

/** DELETE baris sesuai filter. */
export async function deleteRows(table: string, conds: Cond[]): Promise<void> {
  await request('DELETE', table, { query: conds as QueryParam[], prefer: 'return=minimal' });
}

/** Panggil fungsi SQL (RPC). */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const res = await request('POST', `rpc/${fn}`, { body: args });
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}
