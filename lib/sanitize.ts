import { isForbiddenUrl } from './security';

export function sanitizeHtml(input: string): string {
  let out = String(input ?? '').slice(0, 200_000);
  out = out.replace(/<(script|style|iframe|object|embed|form|meta|link|base|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  out = out.replace(/<(script|style|iframe|object|embed|form|meta|link|base|noscript)\b[^>]*\/?>/gi, '');
  out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, '');
  out = out.replace(/(href|src)\s*=\s*(["'])\s*(javascript|vbscript|data):[^"']*\2/gi, '$1=$2#$2');
  out = out.replace(/javascript:/gi, '');

  out = out.replace(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi, (m, d, s, u, text) => {
    const href = d || s || u || '';
    if (isForbiddenUrl(href)) return text || '';
    if (/^https?:\/\//i.test(href) || /^www\./i.test(href)) {
      return `<a href="${href}" rel="nofollow noopener noreferrer" target="_blank">${text || ''}</a>`;
    }
    return m;
  });

  out = out.replace(/<img\b[^>]*src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi, (m, d, s, u) => {
    const src = d || s || u || '';
    if (/^https?:\/\//i.test(src) || /^www\./i.test(src)) return '';
    return m;
  });

  return out;
}

export function plainText(html: string): string {
  return String(html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}
