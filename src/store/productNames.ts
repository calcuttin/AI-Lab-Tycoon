import type { Project, ShippedProduct } from './gameStore';

type Named = { name: string };

export const cleanProductName = (name: string) => (typeof name === "string" ? name : "").trim().replace(/\s+/gu, ' ');
const key = (name: string) => cleanProductName(name).normalize('NFKC').toLowerCase();

function availableName(name: string, taken: Set<string>) {
  if (!taken.has(key(name))) return name;
  for (let n = 2; ; n++) {
    const suffix = ' ' + n;
    const stem = name.slice(0, 80 - suffix.length).replace(/[\uD800-\uDBFF]$/u, '').trimEnd();
    const candidate = stem + suffix;
    if (!taken.has(key(candidate))) return candidate;
  }
}

export function suggestProductName(name: string, catalog: Named[]) {
  return availableName(cleanProductName(name), new Set(catalog.map(item => key(item.name))));
}

// Releases are stored oldest first. Reserve even later names before assigning
// suffixes so an existing "Chat 2" never gets renamed to fix two "Chat" entries.
export function restoreProductNames(shippedProducts: ShippedProduct[], projects: Project[]) {
  const taken = new Set([...shippedProducts, ...projects].map(item => key(item.name)));
  const seen = new Set<string>();
  function restore<T extends Named>(item: T): T {
    const id = key(item.name);
    if (id && !seen.has(id)) {
      seen.add(id);
      return item;
    }
    const name = availableName(cleanProductName(item.name) || 'Untitled', taken);
    taken.add(key(name));
    return { ...item, name };
  }
  return { shippedProducts: shippedProducts.map(restore), projects: projects.map(restore) };
}
