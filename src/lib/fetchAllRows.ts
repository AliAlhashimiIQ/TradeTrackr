/** Supabase returns at most this many rows per request. */
export const PAGE_ROWS = 1000;

interface Page<T> {
  data: T[] | null;
  error: unknown;
}

/**
 * Reads every row of a query, one page after another. Without this, totals for anyone with
 * more than 1,000 trades would quietly leave some out. The query needs a stable order.
 */
export async function fetchAllRows<T>(page: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await page(from, from + PAGE_ROWS - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_ROWS) return rows;
  }
}

/** Splits a long id list so a filter never outgrows the request URL. */
export function chunk<T>(list: T[], size = 150): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}
