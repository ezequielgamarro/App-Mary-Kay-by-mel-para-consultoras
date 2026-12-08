/** La Data API de Supabase devuelve como máximo 1000 filas por consulta. */
export const PAGE_SIZE = 1000;

type Page<T> = { data: T[] | null; error: object | null };

export type AllPages<T> = { rows: T[]; error: null } | { rows: null; error: object };

/** Pide páginas con `.range(desde, hasta)` hasta recibir una incompleta y junta todas las filas. */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<Page<T>>,
  pageSize: number = PAGE_SIZE,
): Promise<AllPages<T>> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error || !data) return { rows: null, error: error ?? {} };
    rows.push(...data);
    if (data.length < pageSize) return { rows, error: null };
  }
}
