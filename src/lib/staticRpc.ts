/**
 * Funciones de la BD que usa la web, reproducidas sobre la copia estática (mismo resultado que el SQL).
 * Fuente: pg_get_functiondef de list_event_facets y get_genres_with_sample_images (29/12/2026).
 */
import type { RpcImpl, Row } from "./staticRest";

const nowIso = () => new Date().toISOString();

const listEventFacets: RpcImpl = async (args, api) => {
  const festival = (args.p_festival ?? null) as boolean | null;
  const country = (args.p_country ?? null) as string | null;
  const citySlug = (args.p_city_slug ?? null) as string | null;
  const genre = (args.p_genre ?? null) as string | null;
  const packs = !!args.p_packs;

  let base: Row[];
  if (packs) {
    base = await api.query("mv_list_packs", { event_date: `gte.${nowIso()}` });
  } else {
    const params: Record<string, string> = { event_date: `gte.${nowIso()}`, is_service: "is.false" };
    if (festival !== null) params.is_festival = `is.${festival}`;
    if (citySlug !== null) params.venue_city_slug = `eq.${citySlug}`;
    if (genre !== null) params.genre = `eq.${genre}`;
    base = await api.query("mv_list_events", params);
  }
  const inc = !country || country === "all" ? base : base.filter((r) => r.country_code === country);

  const countBy = (rows: Row[], key: (r: Row) => string | null) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = key(r);
      if (k) m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  };
  const uniqSorted = (vals: (string | null | undefined)[]) => [...new Set(vals.filter((v): v is string => !!v))].sort();

  const countries = [...countBy(base, (r) => String(r.country_code || "ES")).entries()]
    .sort((a, b) => Number(b[0] === "ES") - Number(a[0] === "ES") || b[1] - a[1])
    .map(([code, count]) => ({ code, count }));
  const cityCounts = countBy(inc, (r) => (r.venue_city as string) || null);
  const topCities = [...cityCounts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 8)
    .map(([v]) => v);

  return {
    countries,
    total: inc.length,
    top_cities: topCities,
    cities: uniqSorted(inc.map((r) => r.venue_city as string)),
    genres: uniqSorted(inc.map((r) => r.genre as string)),
    artists: uniqSorted(inc.flatMap((r) => [r.artist_name as string, ...(((r.attraction_names as string[]) || []) as string[])])),
    months: uniqSorted(
      inc.filter((r) => String(r.event_date || "") < "9999-01-01").map((r) => String(r.event_date || "").slice(0, 7)),
    ),
  };
};

const getGenresWithSampleImages: RpcImpl = async (args, api) => {
  const limit = Number(args.p_limit ?? 4);
  const rows = await api.query("mv_genres_cards", { order: "event_count.desc", limit: String(limit) });
  return rows.map((r) => ({ genre_name: r.genre_name, event_count: r.event_count, sample_image_url: r.image_genres }));
};

export const STATIC_RPCS: Record<string, RpcImpl> = {
  list_event_facets: listEventFacets,
  get_genres_with_sample_images: getGenresWithSampleImages,
};
