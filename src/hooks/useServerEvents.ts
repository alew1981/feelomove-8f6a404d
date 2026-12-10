import { useInfiniteQuery, useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ListFilterValues } from "@/lib/listFilters";
import { NON_CONCERT_PATTERN } from "@/lib/nonConcert";

/**
 * Listados paginados en el servidor (vistas materializadas mv_list_events y mv_list_packs, con índices).
 * Filtros, búsqueda y orden se hacen en la base de datos y solo se descargan
 * PAGE_SIZE eventos cada vez (antes se descargaban todos: hasta 2,9 MB por visita).
 */
export const PAGE_SIZE = 24;

export interface ServerListBase {
  /** true = solo festivales, false = solo conciertos, undefined = ambos */
  festival?: boolean;
  citySlug?: string;
  genre?: string;
  /** Listado de Entrada + hotel (mv_list_packs) */
  packs?: boolean;
  /** Presupuesto máximo por persona (solo packs) */
  budget?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** Texto de búsqueda normalizado (sin acentos ni caracteres que rompan el filtro de PostgREST) */
export const normalizeQuery = (q: string) =>
  q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[%,()*\\]/g, " ").trim().replace(/\s+/g, " ");

const nextMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, "0")}-01`;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildQuery(base: ServerListBase, f: ListFilterValues, from: number, to: number, withCount: boolean): any {
  let q = db
    .from(base.packs ? "mv_list_packs" : "mv_list_events")
    .select("*", withCount ? { count: "exact" } : undefined)
    .gte("event_date", new Date().toISOString());

  if (!base.packs) q = q.eq("is_service", false).not("name", "imatch", NON_CONCERT_PATTERN);
  if (base.festival !== undefined) q = q.eq("is_festival", base.festival);
  if (base.citySlug) q = q.eq("venue_city_slug", base.citySlug);
  if (base.genre) q = q.eq("genre", base.genre);
  if (base.packs && base.budget) q = q.lte("per_person", base.budget);

  if (f.country !== "all") q = q.eq("country_code", f.country);
  if (f.city !== "all") q = q.eq("venue_city", f.city);
  if (f.genre !== "all") q = q.eq("genre", f.genre);
  if (f.artist !== "all") q = q.or(`artist_name.eq."${f.artist.replace(/"/g, "")}",attraction_names.cs.{"${f.artist.replace(/"/g, "")}"}`);
  if (f.month !== "all") q = q.gte("event_date", `${f.month}-01`).lt("event_date", nextMonth(f.month));
  if (f.available) q = q.eq("has_real_availability", true).not("sold_out", "is", true);
  if (f.vip) q = q.eq("is_vip", true);
  const text = normalizeQuery(f.q);
  if (text) q = q.like("search_text", `%${text}%`);

  const sort = base.packs && f.sort === "price-asc" ? "pack" : f.sort;
  switch (sort) {
    case "pack":
      q = q.order("per_person", { ascending: true });
      break;
    case "recent":
      q = q.order("created_at", { ascending: false, nullsFirst: false });
      break;
    case "date-desc":
      q = q.order("event_date", { ascending: false });
      break;
    case "price-asc":
      q = q.order("price_min_incl_fees", { ascending: true, nullsFirst: false });
      break;
    case "price-desc":
      q = q.order("price_min_incl_fees", { ascending: false, nullsFirst: false });
      break;
    default:
      q = q.order("event_date", { ascending: true });
  }
  return q.order("id", { ascending: true }).range(from, to);
}

/** Eventos paginados (24 cada vez) con los filtros aplicados en el servidor */
export function useServerEvents(base: ServerListBase, f: ListFilterValues, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["server-events", base, f],
    enabled,
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ pageParam }) => {
      const from = pageParam * PAGE_SIZE;
      const { data, error, count } = await buildQuery(base, f, from, from + PAGE_SIZE - 1, pageParam === 0);
      if (error) throw error;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return { rows: (data || []) as any[], count: count as number | null };
    },
    getNextPageParam: (last, pages) => (last.rows.length < PAGE_SIZE ? undefined : pages.length),
  });
}

export interface EventFacets {
  countries: { code: string; count: number }[];
  total: number;
  /** Las 8 ciudades con más eventos (para los atajos de ciudad) */
  top_cities: string[];
  cities: string[];
  genres: string[];
  artists: string[];
  months: string[];
}

/** Opciones de los filtros (países con su número, ciudades, géneros, artistas, meses) en una consulta ligera */
export function useEventFacets(base: ServerListBase, country: string) {
  return useQuery({
    queryKey: ["event-facets", base.festival ?? null, base.citySlug ?? null, base.genre ?? null, !!base.packs, country],
    staleTime: 15 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<EventFacets> => {
      const { data, error } = await db.rpc("list_event_facets", {
        p_festival: base.festival ?? null,
        p_country: country,
        p_city_slug: base.citySlug ?? null,
        p_genre: base.genre ?? null,
        p_packs: !!base.packs,
      });
      if (error) throw error;
      return data as EventFacets;
    },
  });
}

/** Precio por persona del pack más barato con los filtros actuales (1 fila) */
export function useCheapestPack(base: ServerListBase, f: ListFilterValues) {
  return useQuery({
    queryKey: ["cheapest-pack", base, f.country, f.city, f.genre, f.artist, f.month, f.q],
    staleTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await buildQuery({ ...base, packs: true }, { ...f, sort: "price-asc" }, 0, 0, false);
      if (error) throw error;
      return data?.[0]?.per_person != null ? Number(data[0].per_person) : null;
    },
  });
}
