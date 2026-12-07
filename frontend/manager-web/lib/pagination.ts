export function parsePage(value: string | null): number {
  if (value === null || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export function resolvePage(requested: number, total: number, pageSize: number): number {
  return Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
}

export function getPageRange(page: number, pageSize: number, total: number) {
  if (total === 0) return { from: 0, to: 0 };
  return { from: (page - 1) * pageSize + 1, to: Math.min(total, page * pageSize) };
}

type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

// Screens with a local filter need every page before they can count, search or select records.
export async function readAllPages<T>(read: (page: number) => Promise<Page<T>>): Promise<Page<T>> {
  const first = await read(1);
  const items = [...first.items];
  for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page++) {
    const next = await read(page);
    items.push(...next.items);
    if (next.items.length < next.pageSize) break;
  }
  return { ...first, items };
}
