export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90)
    .replace(/^-|-$/g, '');
}

/** Slug unik dengan akhiran -2, -3, ... bila sudah dipakai. */
export async function uniqueSlug(base: string, taken: (slug: string) => Promise<boolean>): Promise<string> {
  const root = slugify(base) || 'artikel';
  let slug = root;
  let i = 2;
  while (await taken(slug)) {
    slug = `${root}-${i}`;
    i++;
  }
  return slug;
}
