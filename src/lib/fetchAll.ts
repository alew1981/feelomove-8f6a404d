/**
 * Supabase (PostgREST) devuelve como máximo 1.000 filas por consulta.
 * Con los mercados internacionales hay ~6.000 conciertos futuros, así que
 * los listados se quedaban solo con los 1.000 primeros (y faltaban países).
 * Esta función pide la consulta por páginas, varias a la vez, hasta que una
 * página vuelve incompleta. La consulta debe llevar un orden estable.
 */
const PAGE_SIZE = 1000;
const PARALLEL = 3;
const MAX_PAGES = 30; // tope de seguridad: 30.000 filas

type PageResult<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchAll<T = any>(page: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; start < MAX_PAGES; start += PARALLEL) {
    const batch = await Promise.all(
      Array.from({ length: PARALLEL }, (_, i) => {
        const from = (start + i) * PAGE_SIZE;
        return page(from, from + PAGE_SIZE - 1);
      }),
    );
    for (const { data, error } of batch) {
      if (error) throw error;
      const chunk = data || [];
      rows.push(...chunk);
      if (chunk.length < PAGE_SIZE) return rows;
    }
  }
  return rows;
}
