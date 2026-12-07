type Page<T> = { items: T[]; pageSize: number; total: number };

export async function collectPages<T>(fetchPage: (page: number) => Promise<Page<T>>, idOf: (item: T) => string) {
  const byId = new Map<string, T>();
  for (let page = 1; ; page++) {
    const result = await fetchPage(page);
    for (const item of result.items) byId.set(idOf(item), item);
    if (!result.items.length || page * result.pageSize >= result.total) return [...byId.values()];
  }
}
