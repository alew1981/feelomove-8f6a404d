/**
 * "Recién anunciados": eventos dados de alta en los últimos días.
 * El 6 y 7 de diciembre de 2026 se cargaron de golpe ~5.000 eventos internacionales que no son
 * novedades; la ventana no empieza antes del 8 de diciembre (a partir del 22/12 ya no influye).
 */
export const JUST_ANNOUNCED_DAYS = 14;
export const JUST_ANNOUNCED_FLOOR = "2026-12-08T00:00:00.000Z";

export function justAnnouncedSince(now: Date = new Date()): string {
  const since = new Date(now.getTime() - JUST_ANNOUNCED_DAYS * 24 * 60 * 60 * 1000).toISOString();
  return since > JUST_ANNOUNCED_FLOOR ? since : JUST_ANNOUNCED_FLOOR;
}

/** Los más recientes primero, uno por artista, como mucho `limit`. */
export function pickJustAnnounced<T>(
  rows: T[],
  opts: { since: string; limit: number; createdAt: (r: T) => string | null | undefined; key: (r: T) => string },
): T[] {
  const seen = new Set<string>();
  return rows
    .filter((r) => {
      const c = opts.createdAt(r);
      return !!c && c >= opts.since;
    })
    .sort((a, b) => String(opts.createdAt(b)).localeCompare(String(opts.createdAt(a))))
    .filter((r) => {
      const k = opts.key(r).toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, opts.limit);
}

/**
 * Prioridad de una alta nueva para el público español.
 * Con pesos de demanda (tabla an_demand_weights, recalculada cada noche desde Search Console:
 * impresiones por ficha en España por género, ciudad y artista, media 1) el orden se adapta solo.
 * Sin pesos, reglas del histórico: latino/flamenco/electrónica/hip-hop y ciudades medianas.
 * Siempre: solo España arriba y la ventana de 3 a 6 meses antes del concierto.
 */
export const STRONG_GENRES = /latino|flamenco|rumba|electr|dance|hip-hop|reggaeton|urbano/i;
const BIG_CITIES = /^(madrid|barcelona)$/i;

export interface AnnouncedRow {
  country_code?: string | null;
  genre?: string | null;
  venue_city?: string | null;
  artist_name?: string | null;
  event_date?: string | null;
}

/** dim → (clave en minúsculas → peso, media 1) */
export type DemandWeights = Record<"genre" | "city" | "artist", Map<string, number>>;

export function demandWeightsFromRows(rows: { dim: string; key: string; weight: number }[] | null | undefined): DemandWeights | null {
  if (!rows?.length) return null;
  const w: DemandWeights = { genre: new Map(), city: new Map(), artist: new Map() };
  for (const r of rows) {
    const m = w[r.dim as keyof DemandWeights];
    if (m && r.key && Number.isFinite(Number(r.weight))) m.set(r.key.toLowerCase(), Number(r.weight));
  }
  return w;
}

const cap = (n: number) => Math.min(Math.max(n, 0), 3);

export function spainPriority(r: AnnouncedRow, now: Date = new Date(), weights: DemandWeights | null = null): number {
  if (r.country_code !== "ES") return 0;
  let s = 10;
  const t = r.event_date ? new Date(r.event_date).getTime() : NaN;
  if (!isNaN(t)) {
    const months = (t - now.getTime()) / (30.44 * 24 * 60 * 60 * 1000);
    if (months >= 3 && months <= 6) s += 2;
    else if ((months >= 1.5 && months < 3) || (months > 6 && months <= 9)) s += 1;
  }
  if (weights) {
    const g = weights.genre.get((r.genre || "").toLowerCase());
    const c = weights.city.get((r.venue_city || "").toLowerCase());
    const a = weights.artist.get((r.artist_name || "").toLowerCase());
    s += cap(g ?? 1) + cap(c ?? 1) + (a !== undefined ? cap(a) : 0);
  } else {
    if (STRONG_GENRES.test(r.genre || "")) s += 2;
    if (r.venue_city && !BIG_CITIES.test(r.venue_city)) s += 1;
  }
  return s;
}
