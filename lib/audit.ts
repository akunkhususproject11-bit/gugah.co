import { insertRows } from './supabase';
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getCurrentUser, type SessionUser } from './auth';
import type { Role } from './types';

/** Ubah User-Agent menjadi ringkasan perangkat, mis. "Chrome · Android · Ponsel". */
export function parseDevice(ua: string): string {
  if (!ua) return '';
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : '';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/i.test(ua)
      ? 'Opera'
      : /Chrome\//i.test(ua)
        ? 'Chrome'
        : /Firefox\//i.test(ua)
          ? 'Firefox'
          : /Safari\//i.test(ua)
            ? 'Safari'
            : '';
  const jenis = /Mobi|Android|iPhone|iPod/i.test(ua) ? 'Ponsel' : /iPad|Tablet/i.test(ua) ? 'Tablet' : 'Desktop';
  return [browser, os, jenis].filter(Boolean).join(' · ');
}

function decode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/** Lokasi dari header geolokasi Vercel (x-vercel-ip-*). Kosong bila tidak tersedia. */
export function locationFromHeaders(h: Headers): string {
  const city = (h.get('x-vercel-ip-city') ?? '').trim();
  const region = (h.get('x-vercel-ip-country-region') ?? '').trim();
  const country = (h.get('x-vercel-ip-country') ?? '').trim();
  return [city, region, country].filter(Boolean).map(decode).join(', ');
}

const geoCache = new Map<string, string | null>();

async function lokasiDariIp(ip: string | null): Promise<string | null> {
  if (!ip) return null;
  // Abaikan IP lokal/privat.
  if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/i.test(ip)) return null;
  if (geoCache.has(ip)) return geoCache.get(ip) ?? null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) throw new Error('geo gagal');
    const d = (await res.json()) as { success?: boolean; city?: unknown; region?: unknown; country?: unknown };
    const val = d.success
      ? [d.city, d.region, d.country].filter((x): x is string => typeof x === 'string' && x.trim() !== '').join(', ') || null
      : null;
    geoCache.set(ip, val);
    return val;
  } catch {
    return null;
  }
}

export async function logAudit(opts: {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  ip?: string | null;
  req?: Request;
}): Promise<void> {
  try {
    let h: Headers | null = opts.req?.headers ?? null;
    if (!h) {
      try {
        h = await headers();
      } catch {
        h = null;
      }
    }

    const userAgent = (h?.get('user-agent') ?? '').trim().slice(0, 300) || null;
    const ip = opts.ip ?? (h ? clientIpFromHeaders(h) : null) ?? null;
    const location = (h ? locationFromHeaders(h) || null : null) ?? (await lokasiDariIp(ip));
    const device = parseDevice(userAgent ?? '') || null;

    const base = {
      userId: opts.userId ?? null,
      action: opts.action,
      entity: opts.entity,
      entityId: opts.entityId ?? null,
      ip,
      userAgent,
    };
    try {
      await insertRows('audit_logs', [{ ...base, device, location }]);
    } catch {
      // Kolom device/location belum ada di database: catat tanpa keduanya.
      await insertRows('audit_logs', [base]);
    }
  } catch (e) {
    console.error('Gagal menulis audit log:', e);
  }
}

function clientIpFromHeaders(h: Headers): string {
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (h.get('x-real-ip') ?? '').slice(0, 64);
}

export function clientIp(req: Request): string {
  return clientIpFromHeaders(req.headers);
}

type GuardFail = { user: null; res: NextResponse };
type GuardOk = { user: SessionUser; res: null };

/**
 * Cek login + peran untuk API admin. Untuk request yang mengubah data,
 * Origin (bila ada) harus sama dengan Host untuk mencegah CSRF lintas situs.
 */
export async function guard(req: Request, roles?: Role[]): Promise<GuardOk | GuardFail> {
  const user = await getCurrentUser();
  if (!user) {
    return { user: null, res: NextResponse.json({ error: 'Harus login.' }, { status: 401 }) };
  }
  if (roles && !roles.includes(user.role)) {
    return { user: null, res: NextResponse.json({ error: 'Akses ditolak untuk peran Anda.' }, { status: 403 }) };
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');
    if (origin && host) {
      try {
        if (new URL(origin).host !== host) {
          return { user: null, res: NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 }) };
        }
      } catch {
        return { user: null, res: NextResponse.json({ error: 'Asal permintaan tidak valid.' }, { status: 403 }) };
      }
    }
  }
  return { user, res: null };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    const data = await req.json();
    if (!data || typeof data !== 'object') return null;
    return data as T;
  } catch {
    return null;
  }
}
