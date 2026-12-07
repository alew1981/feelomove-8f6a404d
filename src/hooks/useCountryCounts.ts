import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAll } from "@/lib/fetchAll";
import { countCountries } from "@/components/ListFilters";

/**
 * Número de eventos futuros por país, para los chips del filtro de país.
 * Consulta ligera (solo country_code) y cacheada 30 min, para que el listado
 * pueda pedir al servidor solo los eventos del país elegido en vez de todos.
 */
export function useCountryCounts(tables: string[]) {
  return useQuery({
    queryKey: ["country-counts", ...tables],
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const now = new Date().toISOString();
      const lists = await Promise.all(
        tables.map((table) =>
          fetchAll((from, to) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (supabase as any).from(table).select("country_code").gte("event_date", now).order("id").range(from, to),
          ),
        ),
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return countCountries(lists.flat().map((r: any) => r.country_code || "ES"));
    },
  });
}
