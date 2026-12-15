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
