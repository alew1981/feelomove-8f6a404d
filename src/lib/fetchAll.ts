/**
 * Supabase (PostgREST) devuelve como máximo 1.000 filas por consulta.
 * Con los mercados internacionales hay ~6.000 conciertos futuros, así que
 * los listados se quedaban solo con los 1.000 primeros (y faltaban países).
 * Esta función pide la primera página y, solo si viene llena, las siguientes
 * (varias a la vez) hasta que una vuelve incompleta. La consulta debe llevar un orden estable.
 *
 * Ojo: pedir un rango que empieza más allá de la última fila da error 416
 * (PGRST103 "Requested range not satisfiable"). Se trata como página vacía.
 */
const PAGE_SIZE = 1000;
const PARALLEL = 3;
const MAX_PAGES = 30; // tope de seguridad: 30.000 filas

type PageError = { code?: string; message?: string } | null;
type PageResult<T> = PromiseLike<{ data: T[] | null; error: PageError | unknown }>;

const isOutOfRange = (error: unknown) => {
  const e = error as PageError;
  return !!e && (e.code === "PGRST103" || /range not satisfiable/i.test(e.message || ""));
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchAll<T = any>(page: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const read = ({ data, error }: { data: T[] | null; error: unknown }): T[] => {
    if (error && !isOutOfRange(error)) throw error;
    return error ? [] : data || [];
  };

  const rows = read(await page(0, PAGE_SIZE - 1));
  if (rows.length < PAGE_SIZE) return rows;

  for (let next = 1; next < MAX_PAGES; next += PARALLEL) {
    const batch = await Promise.all(
      Array.from({ length: PARALLEL }, (_, i) => {
        const from = (next + i) * PAGE_SIZE;
        return page(from, from + PAGE_SIZE - 1);
      }),
    );
    for (const result of batch) {
      const chunk = read(result);
      rows.push(...chunk);
      if (chunk.length < PAGE_SIZE) return rows;
    }
  }
  return rows;
}
